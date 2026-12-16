"""Configuration, voice catalog, mood presets, and runtime settings for MaestroPulse."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = BASE_DIR / "data"
FRONTEND_DIR = BASE_DIR / "frontend"
DJ_AUDIO_DIR = FRONTEND_DIR / "static" / "dj_audio"

TASTE_DB_PATH = DATA_DIR / "taste_db.json"
HISTORY_CACHE_PATH = DATA_DIR / "history_cache.json"
RUNTIME_CONFIG_PATH = DATA_DIR / "config.json"

PORT = int(os.getenv("PORT", "5000"))
FLASK_DEBUG = os.getenv("FLASK_DEBUG", "false").lower() == "true"

GEMINI_MODELS = ("gemini-3.5-flash-lite", "gemini-3.8-flash")

VOICE_CATALOG: list[dict[str, str]] = [
    {
        "id": "vi-VN-NamMinhNeural",
        "label": "Nam Minh (Tiếng Việt - Nam)",
        "language": "vi",
        "gender": "Male",
    },
    {
        "id": "vi-VN-HoaiMyNeural",
        "label": "Hoài My (Tiếng Việt - Nữ)",
        "language": "vi",
        "gender": "Female",
    },
    {
        "id": "en-US-AndrewNeural",
        "label": "Andrew (English US - Male)",
        "language": "en",
        "gender": "Male",
    },
    {
        "id": "en-US-AvaNeural",
        "label": "Ava (English US - Female)",
        "language": "en",
        "gender": "Female",
    },
    {
        "id": "en-GB-RyanNeural",
        "label": "Ryan (English UK - Male)",
        "language": "en",
        "gender": "Male",
    },
    {
        "id": "it-IT-DiegoNeural",
        "label": "Diego (Italiano - Male)",
        "language": "it",
        "gender": "Male",
    },
    {
        "id": "it-IT-ElsaNeural",
        "label": "Elsa (Italiano - Female)",
        "language": "it",
        "gender": "Female",
    },
]

MOOD_PRESETS: dict[str, dict[str, str]] = {
    "chill": {
        "label_vi": "Chill Đêm Khuya",
        "label_en": "Late-Night Chill",
        "icon": "☕",
        "description": "Warm, nocturnal, intimate acoustic & R&B/chill grooves",
    },
    "focus": {
        "label_vi": "Tập Trung Học Bài",
        "label_en": "Deep Focus",
        "icon": "📚",
        "description": "Steady, distraction-free instrumental, ambient & classical pulse",
    },
    "energetic": {
        "label_vi": "Năng Lượng & Sôi Động",
        "label_en": "Electric Energy",
        "icon": "⚡",
        "description": "Upbeat pop, electronic, hip-hop & high-tempo momentum",
    },
    "auto": {
        "label_vi": "Tự Do Theo Gu",
        "label_en": "Freeform Taste",
        "icon": "🌌",
        "description": "Autonomous curation shaped dynamically by your listening history",
    },
    "indie": {
        "label_vi": "Lofi / Indie",
        "label_en": "Lofi / Indie",
        "icon": "🎸",
        "description": "Dreamy indie, bedroom pop, and textured lofi beats",
    },
}

DEFAULT_RUNTIME_CONFIG: dict[str, Any] = {
    "api_key": os.getenv("GEMINI_API_KEY", "").strip(),
    "voice": "vi-VN-NamMinhNeural",
    "language": "vi",
    "dj_frequency": "every_track",
    "transition_mode": "mode_a",
    "mood": "auto",
}


def ensure_directories() -> None:
    """Ensure required data and static audio directories exist."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    DJ_AUDIO_DIR.mkdir(parents=True, exist_ok=True)


def load_runtime_config() -> dict[str, Any]:
    """Load persisted runtime configuration merged with defaults and .env."""
    ensure_directories()
    config = dict(DEFAULT_RUNTIME_CONFIG)
    if RUNTIME_CONFIG_PATH.exists():
        try:
            stored = json.loads(RUNTIME_CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(stored, dict):
                for key, value in stored.items():
                    if value is not None and key in config:
                        config[key] = value
        except (OSError, json.JSONDecodeError):
            pass

    if not config.get("api_key"):
        config["api_key"] = os.getenv("GEMINI_API_KEY", "").strip()
    return config


def save_runtime_config(updates: dict[str, Any]) -> dict[str, Any]:
    """Persist validated runtime configuration updates to data/config.json."""
    ensure_directories()
    current = load_runtime_config()

    allowed_voices = {v["id"] for v in VOICE_CATALOG}
    allowed_languages = {"vi", "en", "it", "bilingual"}
    allowed_frequencies = {"every_track", "every_2_tracks", "mood_change_only"}
    allowed_modes = {"mode_a", "mode_b"}

    if "api_key" in updates and isinstance(updates["api_key"], str):
        # Only overwrite if non-empty or explicitly cleared
        current["api_key"] = updates["api_key"].strip()
    if updates.get("voice") in allowed_voices:
        current["voice"] = updates["voice"]
    if updates.get("language") in allowed_languages:
        current["language"] = updates["language"]
    if updates.get("dj_frequency") in allowed_frequencies:
        current["dj_frequency"] = updates["dj_frequency"]
    if updates.get("transition_mode") in allowed_modes:
        current["transition_mode"] = updates["transition_mode"]
    if updates.get("mood") in MOOD_PRESETS:
        current["mood"] = updates["mood"]

    RUNTIME_CONFIG_PATH.write_text(
        json.dumps(current, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return current


def public_config(config: dict[str, Any]) -> dict[str, Any]:
    """Return config safe for frontend consumption (never expose raw API key)."""
    api_key = config.get("api_key", "")
    masked = ""
    if api_key:
        masked = f"{api_key[:4]}...{api_key[-4:]}" if len(api_key) > 8 else "****"
    return {
        "has_api_key": bool(api_key),
        "api_key_masked": masked,
        "voice": config.get("voice", DEFAULT_RUNTIME_CONFIG["voice"]),
        "language": config.get("language", DEFAULT_RUNTIME_CONFIG["language"]),
        "dj_frequency": config.get("dj_frequency", DEFAULT_RUNTIME_CONFIG["dj_frequency"]),
        "transition_mode": config.get("transition_mode", DEFAULT_RUNTIME_CONFIG["transition_mode"]),
        "mood": config.get("mood", DEFAULT_RUNTIME_CONFIG["mood"]),
    }
