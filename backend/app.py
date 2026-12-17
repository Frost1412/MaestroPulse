"""Flask REST API server and static frontend host for MaestroPulse."""

from __future__ import annotations

import json
import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from backend.config import (
    ELEVENLABS_VOICES,
    FRONTEND_DIR,
    MOOD_PRESETS,
    PORT,
    FLASK_DEBUG,
    VOICE_CATALOG,
    ensure_directories,
    load_runtime_config,
    public_config,
    save_runtime_config,
)
from backend.dj_engine import generate_dj_batch
from backend.music_resolver import resolve_track
from backend.taste_store import (
    get_blocked_ids,
    get_stats,
    import_history,
    mark_embed_blocked,
    record_feedback,
    record_played,
    seed_tracks,
)
from backend.tts_engine import synthesize_batch_scripts

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

ensure_directories()

app = Flask(
    __name__,
    static_folder=str(FRONTEND_DIR),
    static_url_path="",
)
CORS(app)


def _should_speak(index: int, transition_type: str, frequency: str) -> bool:
    if frequency == "every_2_tracks":
        return index % 2 == 0
    if frequency == "mood_change_only":
        return transition_type == "mood_shift"
    return True


@app.route("/")
def serve_index() -> Any:
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/api/status", methods=["GET"])
def api_status() -> Any:
    cfg = load_runtime_config()
    stats = get_stats()
    return jsonify(
        {
            "ready": True,
            "has_api_key": bool(cfg.get("api_key")),
            "has_elevenlabs_key": bool(cfg.get("elevenlabs_api_key")),
            "total_tracks": stats["total_tracks"],
            "liked_count": stats["liked_count"],
            "skipped_count": stats["skipped_count"],
            "config": public_config(cfg),
            "voices": VOICE_CATALOG,
            "elevenlabs_voices": ELEVENLABS_VOICES,
            "moods": MOOD_PRESETS,
        }
    )


@app.route("/api/config", methods=["POST"])
def api_config() -> Any:
    payload = request.get_json(silent=True) or {}
    updated = save_runtime_config(payload)
    return jsonify({"ok": True, "config": public_config(updated)})


@app.route("/api/batch", methods=["POST"])
def api_batch() -> Any:
    payload = request.get_json(silent=True) or {}
    cfg = load_runtime_config()

    mood = payload.get("mood") or cfg.get("mood", "auto")
    language = payload.get("language") or cfg.get("language", "vi")
    voice = payload.get("voice") or cfg.get("voice", "vi-VN-HoaiMyNeural")
    tts_provider = payload.get("tts_provider") or cfg.get("tts_provider", "auto")
    elevenlabs_voice_id = payload.get("elevenlabs_voice_id") or cfg.get("elevenlabs_voice_id", "JBFqnCBsd6RMkjVDRZzb")
    elevenlabs_api_key = cfg.get("elevenlabs_api_key", "")
    dj_frequency = payload.get("dj_frequency") or cfg.get("dj_frequency", "every_track")
    current_track = payload.get("current_track")
    exclude_titles = payload.get("exclude_titles") or []

    batch_result = generate_dj_batch(
        api_key=cfg.get("api_key", ""),
        mood=mood,
        language=language,
        current_track=current_track,
        batch_size=5,
        exclude_titles=exclude_titles,
    )

    blocked_ids = get_blocked_ids()
    sequence = batch_result.get("sequence", [])

    def _resolve_seq_item(seq_item: dict[str, Any]) -> dict[str, Any] | None:
        to_track = seq_item.get("to_track", {})
        return resolve_track(
            title=to_track.get("title", ""),
            artist=to_track.get("artist", ""),
            blocked_ids=blocked_ids,
        )

    with ThreadPoolExecutor(max_workers=5) as pool:
        resolved_list = list(pool.map(_resolve_seq_item, sequence))

    resolved_items: list[dict[str, Any]] = []
    scripts_to_synthesize: list[str] = []
    script_indices: list[int] = []

    for idx, (seq_item, resolved) in enumerate(zip(sequence, resolved_list)):
        if not resolved:
            continue

        # Avoid duplicate videoIds within the same batch
        if any(r["track"]["video_id"] == resolved["video_id"] for r in resolved_items):
            continue

        resolved["mood"] = mood
        resolved["language"] = language

        speak = _should_speak(idx, seq_item.get("transition_type", "same_vibe"), dj_frequency)
        dj_script = seq_item.get("dj_script", "") if speak else ""

        item_idx = len(resolved_items)
        resolved_items.append(
            {
                "track": resolved,
                "from_track": seq_item.get("from_track", {}),
                "transition_type": seq_item.get("transition_type", "same_vibe"),
                "dj_script": dj_script,
                "dj_audio_url": None,
            }
        )
        if dj_script:
            scripts_to_synthesize.append(dj_script)
            script_indices.append(item_idx)

    if scripts_to_synthesize:
        audio_urls = synthesize_batch_scripts(
            scripts_to_synthesize,
            voice_id=voice,
            tts_provider=tts_provider,
            elevenlabs_api_key=elevenlabs_api_key,
            elevenlabs_voice_id=elevenlabs_voice_id,
            language=language,
        )
        for idx_pos, url in zip(script_indices, audio_urls):
            resolved_items[idx_pos]["dj_audio_url"] = url

    return jsonify(
        {
            "batch_mood": batch_result.get("batch_mood", mood),
            "source": batch_result.get("source", "fallback"),
            "items": resolved_items,
        }
    )


@app.route("/api/feedback", methods=["POST"])
def api_feedback() -> Any:
    payload = request.get_json(silent=True) or {}
    video_id = (payload.get("video_id") or "").strip()
    action = (payload.get("action") or "").strip().lower()
    elapsed = float(payload.get("elapsed_seconds") or 0)

    if not video_id:
        return jsonify({"ok": False, "error": "Missing video_id"}), 400

    if action == "played":
        record_played(
            video_id=video_id,
            title=payload.get("title", ""),
            artist=payload.get("artist", ""),
            mood=payload.get("mood", "auto"),
            language=payload.get("language", "vi"),
        )
        return jsonify({"ok": True, "stats": get_stats()})

    if action not in {"like", "skip"}:
        return jsonify({"ok": False, "error": "Invalid action"}), 400

    updated = record_feedback(
        video_id=video_id,
        action=action,
        elapsed_seconds=elapsed,
        title=payload.get("title", ""),
        artist=payload.get("artist", ""),
        mood=payload.get("mood", "auto"),
        language=payload.get("language", "vi"),
    )
    return jsonify({"ok": True, "track": updated, "stats": get_stats()})


@app.route("/api/import-history", methods=["POST"])
def api_import_history() -> Any:
    cfg = load_runtime_config()
    api_key = cfg.get("api_key", "")

    if "file" in request.files:
        file_obj = request.files["file"]
        raw_bytes = file_obj.read()
        try:
            raw_data = json.loads(raw_bytes.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            # Treat as newline-separated plain text track list
            text = raw_bytes.decode("utf-8", errors="ignore")
            raw_data = [line.strip() for line in text.splitlines() if line.strip()]
        summary = import_history(raw_data, api_key=api_key)
        return jsonify({"ok": True, "summary": summary, "stats": get_stats()})

    payload = request.get_json(silent=True) or {}
    if isinstance(payload.get("seeds"), list):
        added = seed_tracks(payload["seeds"], mood=payload.get("mood", "auto"))
        return jsonify(
            {
                "ok": True,
                "summary": {"total_processed": added, "music_added": added},
                "stats": get_stats(),
            }
        )

    raw_tracks = payload.get("raw_tracks")
    if raw_tracks is None:
        return jsonify({"ok": False, "error": "No file, raw_tracks, or seeds provided"}), 400

    summary = import_history(raw_tracks, api_key=api_key)
    return jsonify({"ok": True, "summary": summary, "stats": get_stats()})


@app.route("/api/report-error", methods=["POST"])
def api_report_error() -> Any:
    payload = request.get_json(silent=True) or {}
    video_id = (payload.get("video_id") or "").strip()
    if not video_id:
        return jsonify({"ok": False, "error": "Missing video_id"}), 400
    mark_embed_blocked(video_id)
    return jsonify({"ok": True, "video_id": video_id})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=PORT, debug=FLASK_DEBUG)
