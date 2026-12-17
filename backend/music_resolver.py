"""YouTube Music track resolution and embed-safe videoId selection."""

from __future__ import annotations

import logging
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from ytmusicapi import YTMusic

logger = logging.getLogger(__name__)

_ytmusic: YTMusic | None = None


def _get_client() -> YTMusic:
    global _ytmusic
    if _ytmusic is None:
        _ytmusic = YTMusic()
    return _ytmusic


def _parse_duration_seconds(duration_str: str | None) -> int:
    if not duration_str:
        return 0
    parts = duration_str.strip().split(":")
    try:
        nums = [int(p) for p in parts]
    except ValueError:
        return 0
    if len(nums) == 2:
        return nums[0] * 60 + nums[1]
    if len(nums) == 3:
        return nums[0] * 3600 + nums[1] * 60 + nums[2]
    return 0


def _best_thumbnail(item: dict[str, Any], video_id: str) -> str:
    thumbs = item.get("thumbnails") or []
    if thumbs:
        # ytmusicapi usually orders thumbnails from smallest to largest
        url = thumbs[-1].get("url")
        if url:
            return url
    return f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"


def _extract_artist(item: dict[str, Any], fallback_artist: str) -> str:
    artists = item.get("artists") or []
    names = [a.get("name", "").strip() for a in artists if a.get("name")]
    if names:
        return ", ".join(names)
    return fallback_artist


def _score_candidate(item: dict[str, Any]) -> int:
    score = 0
    result_type = item.get("resultType")
    # Regular YouTube videos are far more reliably embeddable on localhost than - Topic art tracks
    if result_type == "video":
        score += 10
    elif result_type == "song":
        score += 4

    artists = item.get("artists") or []
    for artist in artists:
        name = (artist.get("name") or "").lower()
        if name.endswith("- topic"):
            score -= 6

    title = (item.get("title") or "").lower()
    if any(kw in title for kw in ("official music video", "official video", "official audio", "lyrics", "mv", "visualizer", "acoustic")):
        score += 6
    if any(kw in title for kw in ("tiktok", "sub español", "remix", "karaoke", "reaction", "cover", "tutorial", "nightcore", "sped up", "slowed", "8d", "mashup")):
        score -= 12
    return score


def _is_embeddable(video_id: str, client: YTMusic | None = None) -> bool:
    """Check YouTube oEmbed + playabilityStatus to filter out embed-disabled videos."""
    url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={video_id}&format=json"
    req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urlopen(req, timeout=1.0) as resp:
            if resp.status != 200:
                return False
    except HTTPError as exc:
        if exc.code in (401, 403, 404):
            return False
    except (URLError, TimeoutError, OSError):
        pass

    if client is not None:
        try:
            song_info = client.get_song(video_id)
            ps = song_info.get("playabilityStatus") or {}
            if ps.get("status") != "OK" or ps.get("playableInEmbed") is False:
                return False
        except Exception:
            pass
    return True


def _rank_candidates(
    candidates: list[dict[str, Any]],
    blocked: set[str],
) -> list[dict[str, Any]]:
    """Deduplicate, drop blocked ids, and rank candidates best-first."""
    seen: set[str] = set()
    valid = []
    for item in candidates:
        vid = item.get("videoId")
        if not vid or vid in blocked or vid in seen:
            continue
        seen.add(vid)
        valid.append(item)
    valid.sort(key=_score_candidate, reverse=True)
    return valid


MAX_ALTERNATES = 1


def resolve_track(
    title: str,
    artist: str = "",
    blocked_ids: set[str] | None = None,
) -> dict[str, Any] | None:
    """Resolve a track to a playable videoId, plus alternate videoIds of the same song.

    YouTube cannot tell us ahead of time whether an iframe embed will play (labels often
    report "embeddable" but the player still answers Error 101/150). So the frontend gets
    a few ranked alternates and retries the SAME song before giving up on it.
    """
    blocked = blocked_ids or set()
    query = f"{title} {artist}".strip()
    if not query:
        return None

    client = _get_client()
    ranked: list[dict[str, Any]] = []

    for search_filter, limit in (("videos", 6), ("songs", 4)):
        try:
            results = client.search(query, filter=search_filter, limit=limit)
            if results:
                ranked.extend(results)
        except Exception as exc:
            logger.warning("ytmusicapi search failed (%s) for '%s': %s", search_filter, query, exc)

    ranked = _rank_candidates(ranked, blocked)
    if not ranked:
        return None

    chosen = ranked[0]
    for candidate in ranked[:3]:
        if _is_embeddable(candidate["videoId"], client):
            chosen = candidate
            break
    alternates = [c["videoId"] for c in ranked if c["videoId"] != chosen["videoId"]][:MAX_ALTERNATES]

    video_id = chosen["videoId"]
    duration_str = chosen.get("duration") or ""
    duration_seconds = chosen.get("duration_seconds") or _parse_duration_seconds(duration_str)

    return {
        "video_id": video_id,
        "alternates": alternates,
        "title": chosen.get("title") or title,
        "artist": _extract_artist(chosen, artist or "Unknown Artist"),
        "duration": duration_str,
        "duration_seconds": duration_seconds,
        "thumbnail": _best_thumbnail(chosen, video_id),
        "result_type": chosen.get("resultType", "song"),
    }
