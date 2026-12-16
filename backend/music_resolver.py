"""YouTube Music track resolution and embed-safe videoId selection."""

from __future__ import annotations

import logging
from typing import Any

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
    if item.get("resultType") == "song":
        score += 10
    artists = item.get("artists") or []
    for artist in artists:
        name = (artist.get("name") or "").lower()
        if name.endswith("- topic"):
            score += 5
    title = (item.get("title") or "").lower()
    if "live" not in title and "cover" not in title and "karaoke" not in title:
        score += 2
    return score


def resolve_track(
    title: str,
    artist: str = "",
    blocked_ids: set[str] | None = None,
) -> dict[str, Any] | None:
    """Resolve a track title/artist to a clean, embed-friendly YouTube Music videoId."""
    blocked = blocked_ids or set()
    query = f"{title} {artist}".strip()
    if not query:
        return None

    client = _get_client()
    candidates: list[dict[str, Any]] = []

    for search_filter, limit in (("songs", 5), ("videos", 3)):
        try:
            results = client.search(query, filter=search_filter, limit=limit)
            if results:
                candidates.extend(results)
        except Exception as exc:
            logger.warning("ytmusicapi search failed (%s) for '%s': %s", search_filter, query, exc)
        if candidates:
            break

    if not candidates:
        return None

    valid = [
        item
        for item in candidates
        if item.get("videoId") and item["videoId"] not in blocked
    ]
    if not valid:
        return None

    valid.sort(key=_score_candidate, reverse=True)
    chosen = valid[0]
    video_id = chosen["videoId"]
    duration_str = chosen.get("duration") or ""
    duration_seconds = chosen.get("duration_seconds") or _parse_duration_seconds(duration_str)

    return {
        "video_id": video_id,
        "title": chosen.get("title") or title,
        "artist": _extract_artist(chosen, artist or "Unknown Artist"),
        "duration": duration_str,
        "duration_seconds": duration_seconds,
        "thumbnail": _best_thumbnail(chosen, video_id),
        "result_type": chosen.get("resultType", "song"),
    }
