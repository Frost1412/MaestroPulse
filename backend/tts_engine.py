"""Asynchronous TTS engine supporting ElevenLabs (natural human voices) and edge-tts fallback."""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from pathlib import Path

import aiohttp
import edge_tts

from backend.config import DJ_AUDIO_DIR, ensure_directories

logger = logging.getLogger(__name__)

AUDIO_MAX_AGE_SECONDS = 20 * 60  # 20 minutes
ELEVENLABS_TTS_URL = "https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
ELEVENLABS_FLASH_MODEL = "eleven_flash_v2_5"
ELEVENLABS_MULTI_MODEL = "eleven_multilingual_v2"

FALLBACK_VOICE_BY_LANG = {
    "vi": "vi-VN-HoaiMyNeural",
    "en": "en-US-AvaMultilingualNeural",
    "it": "it-IT-ElsaNeural",
    "bilingual": "vi-VN-HoaiMyNeural",
}


def _resolve_edge_voice(voice_id: str, language: str) -> str:
    """Ensure edge-tts voice matches script language so accents never mismatch."""
    lang_prefix = "vi-" if language in ("vi", "bilingual") else f"{language}-"
    if voice_id and voice_id.startswith(lang_prefix):
        return voice_id
    return FALLBACK_VOICE_BY_LANG.get(language, voice_id or "vi-VN-HoaiMyNeural")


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


async def _synthesize_elevenlabs_async(
    text: str,
    elevenlabs_voice_id: str,
    elevenlabs_api_key: str,
    output_path: Path,
    language: str = "vi",
) -> bool:
    """Call ElevenLabs REST API and write MP3 audio to output_path."""
    url = ELEVENLABS_TTS_URL.format(voice_id=elevenlabs_voice_id)
    headers = {
        "xi-api-key": elevenlabs_api_key,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }
    model_id = ELEVENLABS_MULTI_MODEL if language in ("vi", "bilingual") else ELEVENLABS_FLASH_MODEL
    payload = {
        "text": text,
        "model_id": model_id,
        "voice_settings": {
            "stability": 0.45,
            "similarity_boost": 0.78,
            "style": 0.35,
            "use_speaker_boost": True,
        },
    }
    timeout = aiohttp.ClientTimeout(total=15)
    try:
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.post(url, headers=headers, json=payload) as resp:
                if resp.status != 200:
                    err_body = await resp.text()
                    logger.warning(
                        "ElevenLabs TTS failed (%s): %s",
                        resp.status,
                        err_body[:200],
                    )
                    return False
                audio_bytes = await resp.read()
                if audio_bytes:
                    output_path.write_bytes(audio_bytes)
                    return True
                return False
    except Exception as exc:
        logger.warning("ElevenLabs TTS request error: %s", exc)
        return False


async def _synthesize_edge_async(
    text: str,
    voice_id: str,
    output_path: Path,
) -> bool:
    """Synthesize speech using Microsoft Edge TTS."""
    try:
        communicate = edge_tts.Communicate(text, voice_id, rate="-3%")
        await communicate.save(str(output_path))
        return output_path.exists() and output_path.stat().st_size > 0
    except Exception as exc:
        logger.warning("edge-tts synthesis failed (%s): %s", voice_id, exc)
        output_path.unlink(missing_ok=True)
        return False


async def _synthesize_one_async(
    text: str,
    voice_id: str,
    audio_dir: Path = DJ_AUDIO_DIR,
    tts_provider: str = "auto",
    elevenlabs_api_key: str = "",
    elevenlabs_voice_id: str = "JBFqnCBsd6RMkjVDRZzb",
    language: str = "vi",
) -> str | None:
    """Synthesize a single script string into an MP3 file and return its URL path."""
    cleaned = (text or "").strip()
    if not cleaned:
        return None

    ensure_directories()
    filename = f"{uuid.uuid4().hex}.mp3"
    output_path = audio_dir / filename

    use_elevenlabs = (
        tts_provider in ("auto", "elevenlabs") and bool(elevenlabs_api_key.strip())
    )
    if use_elevenlabs:
        ok = await _synthesize_elevenlabs_async(
            cleaned,
            elevenlabs_voice_id,
            elevenlabs_api_key.strip(),
            output_path,
            language=language,
        )
        if ok:
            return f"/static/dj_audio/{filename}"
        output_path.unlink(missing_ok=True)

    # Fallback to language-matched edge-tts
    matched_edge_voice = _resolve_edge_voice(voice_id, language)
    ok = await _synthesize_edge_async(cleaned, matched_edge_voice, output_path)
    if ok:
        return f"/static/dj_audio/{filename}"
    output_path.unlink(missing_ok=True)
    return None


async def _synthesize_many_async(
    scripts: list[str],
    voice_id: str,
    audio_dir: Path = DJ_AUDIO_DIR,
    tts_provider: str = "auto",
    elevenlabs_api_key: str = "",
    elevenlabs_voice_id: str = "JBFqnCBsd6RMkjVDRZzb",
    language: str = "vi",
) -> list[str | None]:
    """Concurrently synthesize a batch of DJ scripts."""
    tasks = [
        _synthesize_one_async(
            script,
            voice_id,
            audio_dir,
            tts_provider=tts_provider,
            elevenlabs_api_key=elevenlabs_api_key,
            elevenlabs_voice_id=elevenlabs_voice_id,
            language=language,
        )
        for script in scripts
    ]
    return list(await asyncio.gather(*tasks))


def synthesize_speech(
    text: str,
    voice_id: str = "vi-VN-HoaiMyNeural",
    audio_dir: Path = DJ_AUDIO_DIR,
    tts_provider: str = "auto",
    elevenlabs_api_key: str = "",
    elevenlabs_voice_id: str = "JBFqnCBsd6RMkjVDRZzb",
    language: str = "vi",
) -> str | None:
    """Synchronous wrapper to synthesize one DJ script and prune stale audio."""
    cleanup_old_audio(audio_dir)
    return asyncio.run(
        _synthesize_one_async(
            text,
            voice_id,
            audio_dir,
            tts_provider=tts_provider,
            elevenlabs_api_key=elevenlabs_api_key,
            elevenlabs_voice_id=elevenlabs_voice_id,
            language=language,
        )
    )


def synthesize_batch_scripts(
    scripts: list[str],
    voice_id: str = "vi-VN-HoaiMyNeural",
    audio_dir: Path = DJ_AUDIO_DIR,
    tts_provider: str = "auto",
    elevenlabs_api_key: str = "",
    elevenlabs_voice_id: str = "JBFqnCBsd6RMkjVDRZzb",
    language: str = "vi",
) -> list[str | None]:
    """Synthesize multiple DJ scripts concurrently and prune stale audio files."""
    cleanup_old_audio(audio_dir)
    if not scripts:
        return []
    return asyncio.run(
        _synthesize_many_async(
            scripts,
            voice_id,
            audio_dir,
            tts_provider=tts_provider,
            elevenlabs_api_key=elevenlabs_api_key,
            elevenlabs_voice_id=elevenlabs_voice_id,
            language=language,
        )
    )
