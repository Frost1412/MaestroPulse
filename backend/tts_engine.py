"""Asynchronous Microsoft Edge TTS engine and automatic audio cleanup."""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from pathlib import Path

import edge_tts

from backend.config import DJ_AUDIO_DIR, ensure_directories

logger = logging.getLogger(__name__)

AUDIO_MAX_AGE_SECONDS = 20 * 60  # 20 minutes


def cleanup_old_audio(
    audio_dir: Path = DJ_AUDIO_DIR,
    max_age_seconds: int = AUDIO_MAX_AGE_SECONDS,
) -> int:
    """Delete synthesized DJ MP3 files older than max_age_seconds."""
    if not audio_dir.exists():
        return 0
    now = time.time()
    removed = 0
    for mp3_file in audio_dir.glob("*.mp3"):
        try:
            if now - mp3_file.stat().st_mtime > max_age_seconds:
                mp3_file.unlink(missing_ok=True)
                removed += 1
        except OSError as exc:
            logger.warning("Failed to remove old audio %s: %s", mp3_file, exc)
    return removed


async def _synthesize_one_async(
    text: str,
    voice_id: str,
    audio_dir: Path = DJ_AUDIO_DIR,
) -> str | None:
    """Synthesize a single script string into an MP3 file and return its URL path."""
    cleaned = (text or "").strip()
    if not cleaned:
        return None

    ensure_directories()
    filename = f"{uuid.uuid4().hex}.mp3"
    output_path = audio_dir / filename

    try:
        communicate = edge_tts.Communicate(cleaned, voice_id, rate="-3%")
        await communicate.save(str(output_path))
        if output_path.exists() and output_path.stat().st_size > 0:
            return f"/static/dj_audio/{filename}"
        output_path.unlink(missing_ok=True)
        return None
    except Exception as exc:
        logger.warning("edge-tts synthesis failed (%s): %s", voice_id, exc)
        output_path.unlink(missing_ok=True)
        return None


async def _synthesize_many_async(
    scripts: list[str],
    voice_id: str,
    audio_dir: Path = DJ_AUDIO_DIR,
) -> list[str | None]:
    """Concurrently synthesize a batch of DJ scripts."""
    tasks = [_synthesize_one_async(script, voice_id, audio_dir) for script in scripts]
    return list(await asyncio.gather(*tasks))


def synthesize_speech(
    text: str,
    voice_id: str = "vi-VN-NamMinhNeural",
    audio_dir: Path = DJ_AUDIO_DIR,
) -> str | None:
    """Synchronous wrapper to synthesize one DJ script and prune stale audio."""
    cleanup_old_audio(audio_dir)
    return asyncio.run(_synthesize_one_async(text, voice_id, audio_dir))


def synthesize_batch_scripts(
    scripts: list[str],
    voice_id: str = "vi-VN-NamMinhNeural",
    audio_dir: Path = DJ_AUDIO_DIR,
) -> list[str | None]:
    """Synthesize multiple DJ scripts concurrently and prune stale audio files."""
    cleanup_old_audio(audio_dir)
    if not scripts:
        return []
    return asyncio.run(_synthesize_many_async(scripts, voice_id, audio_dir))
