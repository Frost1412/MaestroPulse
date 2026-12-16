"""Gemini Cloud AI DJ engine with structured JSON output and 30+ template fallback."""

from __future__ import annotations

import json
import logging
import random
from typing import Any

from google import genai
from google.genai import types

from backend.config import GEMINI_MODELS, MOOD_PRESETS
from backend.taste_store import get_stats, pick_fallback_tracks, pick_user_taste_tracks

logger = logging.getLogger(__name__)

TRANSITION_TYPES = ("same_vibe", "mood_shift", "throwback", "discovery")

# 32+ curated transition templates across languages & transition types for resilient fallback
FALLBACK_TEMPLATES: dict[str, dict[str, list[str]]] = {
    "vi": {
        "same_vibe": [
            "Vừa rồi là {from_title} của {from_artist}. Giữ nguyên mạch cảm xúc này, mời bạn bước vào {to_title} cùng {to_artist}.",
            "Giai điệu {from_title} vừa khép lại thật êm. Tiếp nối không gian ấy là {to_title} qua giọng hát {to_artist}.",
            "Từ dư âm của {from_title}, chúng ta trôi nhẹ sang {to_title} của {to_artist} trong cùng một nhịp thở.",
        ],
        "mood_shift": [
            "Khép lại {from_title}, hãy cùng đổi gió một chút với sắc thái mới từ {to_title} của {to_artist}.",
            "Sau khoảnh khắc lắng đọng cùng {from_artist}, {to_title} từ {to_artist} sẽ mở ra một gam màu khác.",
            "Chuyển nhịp nhẹ nhàng từ {from_title} sang {to_title} của {to_artist}, như ánh đèn vừa đổi sắc trên sân khấu.",
        ],
        "throwback": [
            "Tạm biệt {from_title}, cùng tìm về một giai điệu quen thuộc bạn từng yêu thích: {to_title} của {to_artist}.",
            "Sau {from_title}, hãy để ký ức ùa về với bản nhạc quen thuộc {to_title} từ {to_artist}.",
            "Một chút hoài niệm tiếp nối {from_title}: cùng nghe lại {to_title} của {to_artist} nhé.",
        ],
        "discovery": [
            "Rời khỏi {from_title}, MaestroPulse giới thiệu đến bạn một điểm chạm mới mẻ: {to_title} từ {to_artist}.",
            "Nếu bạn thích {from_artist}, đừng bỏ lỡ {to_title} của {to_artist} ngay sau đây.",
            "Tiếp nối {from_title} là một khám phá mới dành riêng cho gu nhạc của bạn: {to_title} — {to_artist}.",
        ],
    },
    "en": {
        "same_vibe": [
            "That was {from_title} by {from_artist}. Keeping this exact pulse alive, here comes {to_title} from {to_artist}.",
            "As {from_title} fades into the chamber, we glide seamlessly into {to_title} by {to_artist}.",
            "Holding onto the glow of {from_title}, let {to_artist} carry you forward with {to_title}.",
        ],
        "mood_shift": [
            "Stepping away from {from_title}, let us shift the horizon with {to_title} by {to_artist}.",
            "After {from_artist}, the stage lights turn toward a fresh chapter: {to_title} by {to_artist}.",
            "Changing the cadence from {from_title}, {to_artist} arrives next with {to_title}.",
        ],
        "throwback": [
            "Following {from_title}, we revisit a cherished favorite from your collection: {to_title} by {to_artist}.",
            "Moving on from {from_artist}, here is a timeless throwback you know well—{to_title} by {to_artist}.",
        ],
        "discovery": [
            "Beyond {from_title}, allow me to introduce a fresh discovery: {to_title} by {to_artist}.",
            "If {from_artist} resonates with you, lend an ear to {to_title} from {to_artist} up next.",
        ],
    },
    "it": {
        "same_vibe": [
            "Era {from_title} di {from_artist}. Restiamo su questa stessa onda con {to_title} di {to_artist}.",
            "Dopo le note di {from_title}, proseguiamo con l'atmosfera di {to_title} di {to_artist}.",
        ],
        "mood_shift": [
            "Lasciamo {from_title} per cambiare scenario con {to_title} di {to_artist}.",
            "Dopo {from_artist}, una nuova luce entra in sala: ecco {to_title} di {to_artist}.",
        ],
        "throwback": [
            "Dopo {from_title}, torniamo a un brano che ami molto: {to_title} di {to_artist}.",
        ],
        "discovery": [
            "Dopo {from_title}, scopriamo insieme una nuova gemma: {to_title} di {to_artist}.",
        ],
    },
    "bilingual": {
        "same_vibe": [
            "Vừa rồi là {from_title} của {from_artist}. Keeping the same golden vibe, up next is {to_title} by {to_artist}.",
            "As {from_title} gently fades, mời bạn thả mình vào {to_title} của {to_artist}.",
        ],
        "mood_shift": [
            "Khép lại {from_title}, let's shift the atmosphere with {to_title} by {to_artist}.",
            "After {from_artist}, hãy cùng đổi sắc thái với {to_title} từ {to_artist}.",
        ],
        "throwback": [
            "Tiếp nối {from_title}, here is a beloved throwback from your archive: {to_title} by {to_artist}.",
        ],
        "discovery": [
            "Từ giai điệu của {from_title}, allow me to unveil a fresh gem: {to_title} của {to_artist}.",
        ],
    },
}

LANGUAGE_INSTRUCTIONS = {
    "vi": "Write all dj_script lines in natural, poetic yet concise Vietnamese.",
    "en": "Write all dj_script lines in refined, evocative, concise English.",
    "it": "Write all dj_script lines in natural, lyrical Italian suitable for language immersion.",
    "bilingual": (
        "Write all dj_script lines in smooth Vietnamese-English bilingual phrasing "
        "(one sentence or clause in Vietnamese, blending naturally into English)."
    ),
}


def _build_dj_prompt(
    mood: str,
    language: str,
    current_track: dict[str, Any] | None,
    batch_size: int,
    stats: dict[str, Any],
    exclude_titles: list[str],
) -> str:
    mood_info = MOOD_PRESETS.get(mood, MOOD_PRESETS["auto"])
    top_tracks = stats.get("top_tracks", [])[:8]
    disliked_artists = stats.get("disliked_artists", [])[:10]

    anchor = (
        f"{current_track.get('title')} - {current_track.get('artist')}"
        if current_track and current_track.get("title")
        else "Opening of the broadcast"
    )

    return f"""You are MaestroPulse, an opulent yet modern AI radio conductor.
Curate a sequence of {batch_size} real, well-known songs tailored to the listener and write a smooth spoken transition for each pair (from_track -> to_track).

Context:
- Selected Mood: {mood} ({mood_info['description']})
- Anchor (Currently Playing): {anchor}
- Listener's Top Affinity Tracks: {json.dumps(top_tracks, ensure_ascii=False)}
- Disliked Artists (STRICTLY AVOID): {json.dumps(disliked_artists, ensure_ascii=False)}
- Recently Played / Queued Titles (AVOID REPEATING): {json.dumps(exclude_titles[-15:], ensure_ascii=False)}
- Language Style: {LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS['vi'])}

Constraints:
1. Return valid JSON matching this exact schema:
{{
  "batch_mood": "{mood}",
  "sequence": [
    {{
      "from_track": {{"title": "...", "artist": "..."}},
      "to_track": {{"title": "...", "artist": "..."}},
      "transition_type": "same_vibe" | "mood_shift" | "throwback" | "discovery",
      "dj_script": "..."
    }}
  ]
}}
2. Each `dj_script` MUST be 1 to 2 short sentences (15-30 words, ~5 to 7.5 seconds spoken).
3. Never use robotic clichés like "Up next is..." or "Sau đây là bài hát tiếp theo". Reference both the departing track and the arriving track naturally.
4. For the first item, `from_track` should be the Anchor track (or if opening the broadcast, introduce the first song warmly).
5. Ensure every `to_track` is a real, searchable song on YouTube Music."""


def _format_fallback_script(
    transition_type: str,
    language: str,
    from_track: dict[str, str],
    to_track: dict[str, str],
) -> str:
    lang_map = FALLBACK_TEMPLATES.get(language, FALLBACK_TEMPLATES["vi"])
    choices = lang_map.get(transition_type) or lang_map["same_vibe"]
    template = random.choice(choices)
    return template.format(
        from_title=from_track.get("title") or "bản nhạc vừa rồi",
        from_artist=from_track.get("artist") or "nghệ sĩ",
        to_title=to_track.get("title") or "giai điệu tiếp theo",
        to_artist=to_track.get("artist") or "nghệ sĩ",
    )


def _build_strict_taste_prompt(
    language: str,
    current_track: dict[str, Any] | None,
    allowed_tracks: list[dict[str, Any]],
) -> str:
    anchor = (
        f"{current_track.get('title')} - {current_track.get('artist')}"
        if current_track and current_track.get("title")
        else "Opening of the broadcast"
    )
    track_list = [{"title": t["title"], "artist": t["artist"]} for t in allowed_tracks]

    return f"""You are MaestroPulse, an opulent yet modern AI radio conductor.
The listener selected "Nghe Theo Gu" (Personal Taste Only). You MUST use ONLY the songs in the Allowed Tracks list below—do NOT invent, substitute, or add any external songs.

Context:
- Anchor (Currently Playing): {anchor}
- Allowed Tracks (USE ONLY THESE): {json.dumps(track_list, ensure_ascii=False)}
- Language Style: {LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS['vi'])}

Constraints:
1. Return valid JSON matching this exact schema, containing all {len(track_list)} songs from Allowed Tracks:
{{
  "batch_mood": "auto",
  "sequence": [
    {{
      "from_track": {{"title": "...", "artist": "..."}},
      "to_track": {{"title": "...", "artist": "..."}},
      "transition_type": "same_vibe" | "mood_shift" | "throwback" | "discovery",
      "dj_script": "..."
    }}
  ]
}}
2. Each `dj_script` MUST be 1 to 2 short sentences (15-30 words, ~5 to 7.5 seconds spoken).
3. Reference both the departing track and the arriving track naturally."""


def _build_sequence_from_tracks(
    tracks: list[dict[str, Any]],
    mood: str,
    language: str,
    current_track: dict[str, Any] | None,
    source: str = "fallback",
) -> dict[str, Any]:
    sequence: list[dict[str, Any]] = []
    opening_titles = {
        "vi": "giai điệu mở màn",
        "en": "the opening curtain",
        "it": "l'apertura della serata",
        "bilingual": "giai điệu mở màn",
    }
    prev = (
        {
            "title": current_track.get("title", ""),
            "artist": current_track.get("artist", ""),
        }
        if current_track and current_track.get("title")
        else {"title": opening_titles.get(language, "the opening curtain"), "artist": "MaestroPulse"}
    )

    for idx, track in enumerate(tracks):
        if track.get("liked") or track.get("play_count", 0) >= 2:
            t_type = "throwback"
        elif idx == 2 and mood == "auto":
            t_type = "mood_shift"
        elif track.get("play_count", 0) == 0:
            t_type = "discovery"
        else:
            t_type = "same_vibe"

        to_track = {"title": track["title"], "artist": track["artist"]}
        script = _format_fallback_script(t_type, language, prev, to_track)
        sequence.append(
            {
                "from_track": prev,
                "to_track": to_track,
                "transition_type": t_type,
                "dj_script": script,
            }
        )
        prev = to_track

    return {"batch_mood": mood, "sequence": sequence, "source": source}


def _generate_fallback_sequence(
    mood: str,
    language: str,
    current_track: dict[str, Any] | None,
    batch_size: int,
    exclude_titles: set[str],
) -> dict[str, Any]:
    tracks = pick_fallback_tracks(mood=mood, count=batch_size, exclude_titles=exclude_titles)
    return _build_sequence_from_tracks(tracks, mood, language, current_track, source="fallback")


def generate_dj_batch(
    api_key: str,
    mood: str = "auto",
    language: str = "vi",
    current_track: dict[str, Any] | None = None,
    batch_size: int = 5,
    exclude_titles: list[str] | None = None,
) -> dict[str, Any]:
    """Generate a batch of 5 paired tracks + DJ scripts via Gemini, with resilient fallback."""
    excluded_list = exclude_titles or []
    excluded_set = {t.lower() for t in excluded_list if t}
    if current_track and current_track.get("title"):
        excluded_set.add(current_track["title"].lower())

    strict_taste_tracks: list[dict[str, Any]] = []
    if mood == "auto":
        strict_taste_tracks = pick_user_taste_tracks(
            count=batch_size,
            exclude_titles=excluded_set,
        )

    if not api_key:
        if strict_taste_tracks:
            return _build_sequence_from_tracks(
                strict_taste_tracks, mood, language, current_track, source="taste_archive"
            )
        return _generate_fallback_sequence(
            mood, language, current_track, batch_size, excluded_set
        )

    if strict_taste_tracks:
        prompt = _build_strict_taste_prompt(
            language=language,
            current_track=current_track,
            allowed_tracks=strict_taste_tracks,
        )
        allowed_titles = {t["title"].strip().lower() for t in strict_taste_tracks}
    else:
        stats = get_stats()
        prompt = _build_dj_prompt(
            mood=mood,
            language=language,
            current_track=current_track,
            batch_size=batch_size,
            stats=stats,
            exclude_titles=excluded_list,
        )
        allowed_titles = None

    client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=12000))
    for model_name in GEMINI_MODELS:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.75,
                ),
            )
            data = json.loads(response.text)
            sequence = data.get("sequence")
            if isinstance(sequence, list) and len(sequence) > 0:
                valid_items = []
                for item in sequence[:batch_size]:
                    to_t = item.get("to_track") or {}
                    from_t = item.get("from_track") or {}
                    title_str = (to_t.get("title") or "").strip()
                    if not title_str:
                        continue
                    if allowed_titles is not None and title_str.lower() not in allowed_titles:
                        continue
                    t_type = item.get("transition_type", "same_vibe")
                    if t_type not in TRANSITION_TYPES:
                        t_type = "same_vibe"
                    script = (item.get("dj_script") or "").strip()
                    if not script:
                        script = _format_fallback_script(t_type, language, from_t, to_t)
                    valid_items.append(
                        {
                            "from_track": {
                                "title": from_t.get("title", ""),
                                "artist": from_t.get("artist", ""),
                            },
                            "to_track": {
                                "title": title_str,
                                "artist": to_t.get("artist", ""),
                            },
                            "transition_type": t_type,
                            "dj_script": script,
                        }
                    )
                if valid_items:
                    return {
                        "batch_mood": data.get("batch_mood", mood),
                        "sequence": valid_items,
                        "source": model_name,
                    }
        except Exception as exc:
            logger.warning("Gemini DJ batch failed (%s): %s", model_name, exc)

    if strict_taste_tracks:
        return _build_sequence_from_tracks(
            strict_taste_tracks, mood, language, current_track, source="taste_archive"
        )
    return _generate_fallback_sequence(
        mood, language, current_track, batch_size, excluded_set
    )
