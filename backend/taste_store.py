"""Taste persistence, two-tier Google Takeout history filtering, and Like/Skip scoring."""

from __future__ import annotations

import hashlib
import json
import logging
import os
import random
import threading
from datetime import datetime, timezone
from typing import Any

from google import genai
from google.genai import types

from backend.config import (
    GEMINI_MODELS,
    HISTORY_CACHE_PATH,
    TASTE_DB_PATH,
    ensure_directories,
)

logger = logging.getLogger(__name__)
_db_lock = threading.RLock()

NON_MUSIC_KEYWORDS = (
    "review",
    "unboxing",
    "tutorial",
    "how to",
    "vlog",
    "gameplay",
    "ep.",
    "tập ",
    "part ",
    "reaction",
    "podcast",
    "highlights",
    "news",
    "bản tin",
    "trailer",
    "interview",
)

MUSIC_TITLE_KEYWORDS = (
    "official audio",
    "official music video",
    "lyrics",
    "visualizer",
    "acoustic",
    "live session",
    "ost",
)

# Built-in curated seed catalog used when taste_db.json has no tracks yet
STARTER_CATALOG: list[dict[str, str]] = [
    {"title": "Lạ Lùng", "artist": "Vũ.", "mood": "chill", "language": "vi"},
    {"title": "Bước Qua Nhau", "artist": "Vũ.", "mood": "chill", "language": "vi"},
    {"title": "Nàng Thơ", "artist": "Hoàng Dũng", "mood": "chill", "language": "vi"},
    {"title": "Chìm Sâu", "artist": "MCK", "mood": "chill", "language": "vi"},
    {"title": "Có Hẹn Với Thanh Xuân", "artist": "MONSTAR", "mood": "energetic", "language": "vi"},
    {"title": "See Tình", "artist": "Hoàng Thùy Linh", "mood": "energetic", "language": "vi"},
    {"title": "Tiny Love", "artist": "Thịnh Suy", "mood": "indie", "language": "vi"},
    {"title": "id 072019", "artist": "W/n", "mood": "chill", "language": "vi"},
    {"title": "Nơi Này Có Anh", "artist": "Sơn Tùng M-TP", "mood": "energetic", "language": "vi"},
    {"title": "Clair de Lune", "artist": "Claude Debussy", "mood": "focus", "language": "instrumental"},
    {"title": "Experience", "artist": "Ludovico Einaudi", "mood": "focus", "language": "instrumental"},
    {"title": "Nuvole Bianche", "artist": "Ludovico Einaudi", "mood": "focus", "language": "instrumental"},
    {"title": "Gymnopédie No. 1", "artist": "Erik Satie", "mood": "focus", "language": "instrumental"},
    {"title": "Fly Me to the Moon", "artist": "Frank Sinatra", "mood": "chill", "language": "en"},
    {"title": "Vienna", "artist": "Billy Joel", "mood": "chill", "language": "en"},
    {"title": "Nightcall", "artist": "Kavinsky", "mood": "indie", "language": "en"},
    {"title": "Sparks", "artist": "Coldplay", "mood": "indie", "language": "en"},
    {"title": "Blinding Lights", "artist": "The Weeknd", "mood": "energetic", "language": "en"},
    {"title": "Levitating", "artist": "Dua Lipa", "mood": "energetic", "language": "en"},
    {"title": "L'italiano", "artist": "Toto Cutugno", "mood": "chill", "language": "it"},
]


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _make_key(title: str, artist: str) -> str:
    raw = f"{title.strip().lower()}::{artist.strip().lower()}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]


def _clean_takeout_title(raw_title: str) -> str:
    title = (raw_title or "").strip()
    for prefix in ("Watched ", "Đã xem ", "Searched for ", "Đã tìm kiếm "):
        if title.startswith(prefix):
            title = title[len(prefix) :].strip()
    return title


def _split_title_artist(title: str, channel: str = "") -> tuple[str, str]:
    cleaned = _clean_takeout_title(title)
    if " - " in cleaned:
        left, right = cleaned.split(" - ", 1)
        return right.strip(), left.strip()
    artist = channel.replace(" - Topic", "").strip() if channel else "Unknown Artist"
    return cleaned, artist


def _atomic_write_json(path: Any, payload: Any) -> None:
    tmp_path = path.with_suffix(".tmp")
    tmp_path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    os.replace(tmp_path, path)


def load_taste_db() -> dict[str, Any]:
    with _db_lock:
        ensure_directories()
        default_db: dict[str, Any] = {
            "tracks": {},
            "recent_track_ids": [],
            "disliked_artists": [],
        }
        if not TASTE_DB_PATH.exists():
            return default_db
        try:
            data = json.loads(TASTE_DB_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                data.setdefault("tracks", {})
                data.setdefault("recent_track_ids", [])
                data.setdefault("disliked_artists", [])
                return data
        except (OSError, json.JSONDecodeError) as exc:
            logger.warning("Failed to read taste_db.json: %s", exc)
        return default_db


def save_taste_db(db: dict[str, Any]) -> None:
    with _db_lock:
        ensure_directories()
        _atomic_write_json(TASTE_DB_PATH, db)


def load_history_cache() -> dict[str, Any]:
    with _db_lock:
        ensure_directories()
        if not HISTORY_CACHE_PATH.exists():
            return {}
        try:
            data = json.loads(HISTORY_CACHE_PATH.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except (OSError, json.JSONDecodeError):
            return {}


def save_history_cache(cache: dict[str, Any]) -> None:
    with _db_lock:
        ensure_directories()
        _atomic_write_json(HISTORY_CACHE_PATH, cache)


def prefilter_history_item(title: str, channel: str = "") -> str:
    """Tier 1 (0ms) rule-based classification: 'music', 'non_music', or 'unsure'."""
    t_lower = _clean_takeout_title(title).lower()
    c_lower = (channel or "").strip().lower()

    if not t_lower or t_lower in {"deleted video", "private video", "visited youtube music"}:
        return "non_music"

    if any(kw in t_lower for kw in NON_MUSIC_KEYWORDS):
        return "non_music"

    if c_lower.endswith("- topic") or any(kw in t_lower for kw in MUSIC_TITLE_KEYWORDS):
        return "music"

    return "unsure"


def _classify_unsure_batch_with_gemini(
    items: list[dict[str, str]],
    api_key: str,
) -> list[dict[str, Any]]:
    """Tier 2: Classify ambiguous history entries in batches of 50-100 via Gemini."""
    if not api_key or not items:
        return []

    client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=12000))
    results: list[dict[str, Any]] = []
    batch_size = 60

    for idx in range(0, len(items), batch_size):
        chunk = items[idx : idx + batch_size]
        payload_lines = [
            f"{i}. title={entry['title']!r} | channel={entry.get('channel', '')!r}"
            for i, entry in enumerate(chunk)
        ]
        prompt = (
            "Classify each YouTube entry as 'music' or 'non_music'. "
            "For music entries, extract clean song title, artist, mood "
            "(one of: chill, focus, energetic, melancholic, indie), and language "
            "(one of: vi, en, it, instrumental).\n"
            "Return JSON matching: "
            '{"items": [{"index": 0, "category": "music"|"non_music", '
            '"title": "...", "artist": "...", "mood": "chill", "language": "vi"}]}\n\n'
            + "\n".join(payload_lines)
        )

        parsed = None
        for model_name in GEMINI_MODELS:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.1,
                    ),
                )
                parsed = json.loads(response.text)
                break
            except Exception as exc:
                logger.warning("Gemini history classification failed (%s): %s", model_name, exc)

        if isinstance(parsed, dict) and isinstance(parsed.get("items"), list):
            for entry in parsed["items"]:
                item_idx = entry.get("index")
                if isinstance(item_idx, int) and 0 <= item_idx < len(chunk):
                    results.append(
                        {
                            "cache_key": chunk[item_idx]["cache_key"],
                            "category": entry.get("category", "non_music"),
                            "title": entry.get("title") or chunk[item_idx]["title"],
                            "artist": entry.get("artist") or chunk[item_idx].get("channel", "Unknown Artist"),
                            "mood": entry.get("mood", "chill"),
                            "language": entry.get("language", "en"),
                        }
                    )
    return results


def _normalize_import_entries(raw_data: Any) -> list[dict[str, str]]:
    """Normalize Google Takeout JSON or raw string/object lists into uniform dicts."""
    entries: list[dict[str, str]] = []
    if isinstance(raw_data, list):
        for row in raw_data:
            if isinstance(row, str):
                text = row.strip()
                if text:
                    entries.append({"title": text, "channel": "", "url": text})
            elif isinstance(row, dict):
                title = row.get("title") or row.get("name") or ""
                subtitles = row.get("subtitles") or []
                channel = ""
                if isinstance(subtitles, list) and subtitles and isinstance(subtitles[0], dict):
                    channel = subtitles[0].get("name", "")
                elif isinstance(row.get("artist"), str):
                    channel = row["artist"]
                url = row.get("titleUrl") or row.get("url") or title
                if title:
                    entries.append({"title": title, "channel": channel, "url": url})
    return entries


def import_history(raw_data: Any, api_key: str = "") -> dict[str, int]:
    """Run 2-tier filtering on imported history, cache results, and update taste_db.json."""
    entries = _normalize_import_entries(raw_data)
    if not entries:
        return {"total_processed": 0, "music_added": 0, "non_music_filtered": 0, "cached_hits": 0}

    db = load_taste_db()
    cache = load_history_cache()

    music_added = 0
    non_music_filtered = 0
    cached_hits = 0
    unsure_queue: list[dict[str, str]] = []

    for entry in entries:
        cleaned_title = _clean_takeout_title(entry["title"])
        cache_key = hashlib.sha1(
            f"{entry['url']}::{cleaned_title}".encode("utf-8")
        ).hexdigest()[:20]

        if cache_key in cache:
            cached_hits += 1
            cached_item = cache[cache_key]
            if cached_item.get("category") == "music":
                _upsert_track(
                    db,
                    title=cached_item["title"],
                    artist=cached_item["artist"],
                    mood=cached_item.get("mood", "chill"),
                    language=cached_item.get("language", "en"),
                )
                music_added += 1
            else:
                non_music_filtered += 1
            continue

        tier1 = prefilter_history_item(cleaned_title, entry["channel"])
        if tier1 == "non_music":
            cache[cache_key] = {"category": "non_music", "title": cleaned_title}
            non_music_filtered += 1
        elif tier1 == "music":
            song_title, artist = _split_title_artist(cleaned_title, entry["channel"])
            cache[cache_key] = {
                "category": "music",
                "title": song_title,
                "artist": artist,
                "mood": "chill",
                "language": "vi" if any(ord(c) > 127 for c in song_title) else "en",
            }
            _upsert_track(
                db,
                title=song_title,
                artist=artist,
                mood="chill",
                language=cache[cache_key]["language"],
            )
            music_added += 1
        else:
            unsure_queue.append(
                {
                    "cache_key": cache_key,
                    "title": cleaned_title,
                    "channel": entry["channel"],
                }
            )

    if unsure_queue and api_key:
        classified = _classify_unsure_batch_with_gemini(unsure_queue[:300], api_key)
        classified_map = {item["cache_key"]: item for item in classified}
        for item in unsure_queue:
            res = classified_map.get(item["cache_key"])
            if res:
                cache[item["cache_key"]] = res
                if res["category"] == "music":
                    _upsert_track(
                        db,
                        title=res["title"],
                        artist=res["artist"],
                        mood=res.get("mood", "chill"),
                        language=res.get("language", "en"),
                    )
                    music_added += 1
                else:
                    non_music_filtered += 1
    elif unsure_queue:
        # Without API key, heuristically treat "Artist - Title" lines as music
        for item in unsure_queue:
            if " - " in item["title"]:
                song_title, artist = _split_title_artist(item["title"], item["channel"])
                _upsert_track(db, title=song_title, artist=artist, mood="chill", language="en")
                music_added += 1

    save_history_cache(cache)
    save_taste_db(db)
    return {
        "total_processed": len(entries),
        "music_added": music_added,
        "non_music_filtered": non_music_filtered,
        "cached_hits": cached_hits,
    }


def _upsert_track(
    db: dict[str, Any],
    title: str,
    artist: str,
    mood: str = "chill",
    language: str = "vi",
    video_id: str | None = None,
    score_delta: int = 0,
) -> str:
    tracks = db["tracks"]
    key = video_id or _make_key(title, artist)
    existing = tracks.get(key)
    if existing:
        existing["score"] = existing.get("score", 1) + score_delta
        return key

    tracks[key] = {
        "title": title.strip(),
        "artist": artist.strip() or "Unknown Artist",
        "mood": mood,
        "language": language,
        "score": max(1, 1 + score_delta),
        "play_count": 0,
        "liked": False,
        "skipped": 0,
        "embed_blocked": False,
        "last_played": None,
    }
    return key


def seed_tracks(seeds: list[str], mood: str = "auto") -> int:
    """Quick Seed: add 3-5 favorite artists or tracks directly into taste_db.json."""
    db = load_taste_db()
    added = 0
    for raw in seeds:
        text = (raw or "").strip()
        if not text:
            continue
        if " - " in text:
            artist, title = [part.strip() for part in text.split(" - ", 1)]
        else:
            title, artist = text, text
        _upsert_track(db, title=title, artist=artist, mood=mood, language="vi", score_delta=2)
        added += 1
    save_taste_db(db)
    return added


def record_feedback(
    video_id: str,
    action: str,
    elapsed_seconds: float = 0.0,
    title: str = "",
    artist: str = "",
    mood: str = "chill",
    language: str = "vi",
) -> dict[str, Any]:
    """Update track score and artist affinity on Like or Skip."""
    with _db_lock:
        db = load_taste_db()
        tracks = db["tracks"]

        if video_id not in tracks:
            tracks[video_id] = {
                "title": title or "Unknown Track",
                "artist": artist or "Unknown Artist",
                "mood": mood,
                "language": language,
                "score": 1,
                "play_count": 1,
                "liked": False,
                "skipped": 0,
                "embed_blocked": False,
                "last_played": _utc_now_iso(),
            }

        track = tracks[video_id]
        if action == "like":
            track["liked"] = True
            track["score"] = track.get("score", 1) + 3
        elif action == "skip":
            track["skipped"] = track.get("skipped", 0) + 1
            penalty = 2 if elapsed_seconds < 20 else 1
            track["score"] = track.get("score", 1) - penalty

            artist_name = track.get("artist", "")
            if artist_name and track["skipped"] >= 3 and not track.get("liked"):
                disliked = db.setdefault("disliked_artists", [])
                if artist_name not in disliked:
                    disliked.append(artist_name)

        save_taste_db(db)
        return track


def record_played(
    video_id: str,
    title: str,
    artist: str,
    mood: str = "chill",
    language: str = "vi",
) -> None:
    """Record a track play and maintain recent_track_ids window."""
    with _db_lock:
        db = load_taste_db()
        tracks = db["tracks"]
        if video_id not in tracks:
            tracks[video_id] = {
                "title": title,
                "artist": artist,
                "mood": mood,
                "language": language,
                "score": 1,
                "play_count": 0,
                "liked": False,
                "skipped": 0,
                "embed_blocked": False,
                "last_played": None,
            }
        tracks[video_id]["play_count"] = tracks[video_id].get("play_count", 0) + 1
        tracks[video_id]["last_played"] = _utc_now_iso()

        recent = db.setdefault("recent_track_ids", [])
        if video_id in recent:
            recent.remove(video_id)
        recent.append(video_id)
        db["recent_track_ids"] = recent[-30:]
        save_taste_db(db)


def mark_embed_blocked(video_id: str) -> None:
    """Flag a videoId as embed_blocked so it is never selected again."""
    if not video_id:
        return
    with _db_lock:
        db = load_taste_db()
        track = db["tracks"].get(video_id)
        if track:
            track["embed_blocked"] = True
        else:
            db["tracks"][video_id] = {
                "title": "Blocked Video",
                "artist": "Unknown",
                "mood": "auto",
                "language": "en",
                "score": -10,
                "play_count": 0,
                "liked": False,
                "skipped": 0,
                "embed_blocked": True,
                "last_played": None,
            }
        save_taste_db(db)


def get_blocked_ids() -> set[str]:
    db = load_taste_db()
    return {
        vid
        for vid, info in db.get("tracks", {}).items()
        if info.get("embed_blocked")
    }


def get_stats() -> dict[str, Any]:
    db = load_taste_db()
    tracks = db.get("tracks", {})
    liked_count = sum(1 for t in tracks.values() if t.get("liked"))
    skipped_count = sum(int(t.get("skipped", 0)) for t in tracks.values())

    ranked = sorted(
        tracks.values(),
        key=lambda t: (t.get("liked", False), t.get("score", 0), t.get("play_count", 0)),
        reverse=True,
    )
    top_tracks = [
        {"title": t["title"], "artist": t["artist"], "mood": t.get("mood", "chill")}
        for t in ranked[:12]
        if not t.get("embed_blocked")
    ]

    return {
        "total_tracks": len(tracks),
        "liked_count": liked_count,
        "skipped_count": skipped_count,
        "recent_track_ids": db.get("recent_track_ids", []),
        "disliked_artists": db.get("disliked_artists", []),
        "top_tracks": top_tracks,
    }


def pick_user_taste_tracks(
    count: int = 5,
    exclude_titles: set[str] | None = None,
) -> list[dict[str, Any]]:
    """Select tracks strictly from the user's own taste_db.json (no STARTER_CATALOG)."""
    db = load_taste_db()
    recent_ids = set(db.get("recent_track_ids", []))
    disliked = {a.lower() for a in db.get("disliked_artists", [])}
    excluded = {t.lower() for t in (exclude_titles or set())}

    def _collect(ignore_recent: bool) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for vid, info in db.get("tracks", {}).items():
            if info.get("embed_blocked"):
                continue
            if not ignore_recent and vid in recent_ids:
                continue
            if info.get("artist", "").lower() in disliked:
                continue
            if info.get("title", "").lower() in excluded:
                continue
            items.append(
                {
                    "title": info["title"],
                    "artist": info["artist"],
                    "mood": info.get("mood", "auto"),
                    "language": info.get("language", "vi"),
                    "liked": info.get("liked", False),
                    "play_count": info.get("play_count", 0),
                    "score": info.get("score", 1),
                }
            )
        return items

    pool = _collect(ignore_recent=False)
    if len(pool) < count:
        pool = _collect(ignore_recent=True)

    if not pool:
        return []

    random.shuffle(pool)
    pool.sort(key=lambda t: (t.get("liked", False), t.get("score", 1)), reverse=True)
    top_slice = pool[: max(count * 3, count)]
    random.shuffle(top_slice)
    return top_slice[:count]


def pick_fallback_tracks(
    mood: str = "auto",
    count: int = 5,
    exclude_titles: set[str] | None = None,
) -> list[dict[str, Any]]:
    """Select tracks from taste_db.json or STARTER_CATALOG when Gemini is unavailable."""
    db = load_taste_db()
    recent_ids = set(db.get("recent_track_ids", []))
    disliked = {a.lower() for a in db.get("disliked_artists", [])}
    excluded = {t.lower() for t in (exclude_titles or set())}

    pool: list[dict[str, Any]] = []
    for vid, info in db.get("tracks", {}).items():
        if info.get("embed_blocked") or vid in recent_ids:
            continue
        if info.get("artist", "").lower() in disliked:
            continue
        if info.get("title", "").lower() in excluded:
            continue
        if mood != "auto" and info.get("mood") not in (mood, "auto", None):
            continue
        pool.append(
            {
                "title": info["title"],
                "artist": info["artist"],
                "mood": info.get("mood", mood),
                "language": info.get("language", "vi"),
                "liked": info.get("liked", False),
                "play_count": info.get("play_count", 0),
                "score": info.get("score", 1),
            }
        )

    if len(pool) < count:
        starter = [
            dict(item, liked=False, play_count=0, score=1)
            for item in STARTER_CATALOG
            if (mood == "auto" or item["mood"] == mood)
            and item["title"].lower() not in excluded
        ]
        if len(starter) < count:
            starter = [
                dict(item, liked=False, play_count=0, score=1)
                for item in STARTER_CATALOG
                if item["title"].lower() not in excluded
            ]
        pool.extend(starter)

    random.shuffle(pool)
    pool.sort(key=lambda t: t.get("score", 1), reverse=True)
    top_slice = pool[: max(count * 2, count)]
    random.shuffle(top_slice)
    return top_slice[:count]
