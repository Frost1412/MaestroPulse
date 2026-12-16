<div align="center">

# ✦ MAESTROPULSE ✦

### *The Sovereign AI Radio Conductor — Renaissance Grandeur Meets Modern Precision*

**An autonomous, Renaissance-inspired AI radio conductor crafted for listeners who crave a living, breathing broadcast—free from heavy local models or subscription walls.**

[![Vibe](https://img.shields.io/badge/Aesthetic-Renaissance%20%C3%97%20Modern-d4af37?style=for-the-badge)]()
[![Languages](https://img.shields.io/badge/Broadcast-English%20%7C%20Ti%E1%BA%BFng%20Vi%E1%BB%87t-7c3aed?style=for-the-badge)]()
[![AI Brain](https://img.shields.io/badge/AI%20Brain-Google%20Gemini%20Cloud-1f2937?style=for-the-badge)]()
[![Voice](https://img.shields.io/badge/Voice-Microsoft%20Edge%20TTS-1f2937?style=for-the-badge)]()

</div>

---

## 🏛️ Aesthetic & Vision: A Gilded Salon in the Digital Age

In the grand courts of the Renaissance, the *Maestro di Cappella* did far more than summon musicians—they read the atmosphere of the chamber, wove individual works into an unbroken emotional tapestry, and ushered in each new movement with effortless poise.

**MaestroPulse** resurrects that timeless artistry for the modern era. It is not a sterile shuffle button, nor a cold algorithm reciting *"Up next..."* between tracks. It is a **living radio salon**:

- **Opulent Renaissance Soul, Razor-Sharp Modernity:** Wrapped in a Dark Obsidian canvas adorned with **Renaissance Gold**, **Electric Violet**, and subtle glassmorphism, the 3-column interface pairs classical theatrical grandeur with `250ms`-precision acoustic engineering.
- **Bilingual at Its Core:** Engineered primarily for **English** and **Vietnamese** (`en` / `vi`), the Maestro speaks, curates, and bridges worlds in both tongues—with optional `bilingual` and Italian (`it`) voice synthesis for language immersion.
- **Effortless & Unchained:** No local AI weights to download, no private music library to hoard, and no paywalls standing between you and your own private broadcast.

---

## ⚡ Core Architectural Principles

```text
  [ Listening Taste ] ──► [ Gemini Cloud AI ] ──► [ ytmusicapi Discovery ]
                                   │                         │
                                   ▼                         ▼
                      [ edge-tts Conductor ] ──► [ 250ms Playback Engine ]
                                                    (0ms Transition Queue)
```

1. **Zero Local LLM Bloat**  
   No local weights, no Ollama, no GPU requirements. All semantic reasoning, mood interpretation, and transition scripting run on the **Google Gemini Cloud API** (`google-genai`, targeting `gemini-2.5-flash` / `gemini-2.0-flash` free tier with structured JSON schemas).
2. **Zero Offline Music Library**  
   No local MP3 hoarding or manual folder curation. Tracks are discovered via `ytmusicapi` and streamed directly through the **YouTube IFrame Player API**.
3. **Prefetch & Batching First (`0ms` Transition Latency)**  
   Gemini curates sequences in batches (`batch_size = 5`) and `edge-tts` pre-renders DJ voiceovers in the background while the current track plays. When the queue drops to `<= 2` tracks, the next batch is prefetched automatically.
4. **Unbreakable Broadcast Resilience (Fallback Engine)**  
   If Gemini hits a rate limit (`429`), timeout, or malformed response, the backend seamlessly draws from your local `taste_db.json` and pairs tracks using **30+ curated transition templates** so the broadcast never falls silent.

---

## 🎼 The Four Movements of the System

### I. Two-Tier Taste & History Pipeline (`taste_store.py`)
Arrive with years of exported **Google Takeout** history (`watch-history.json` / `search-history.json`), a **Quick Seed** (3–5 favorite artists or tracks), or **Guest Mode** (pick a mood preset):
- **Tier 1 — Rule-Based Pre-Filter (`0ms`):** Immediately sweeps aside non-music noise (`Review`, `Unboxing`, `Tutorial`, `Vlog`, `Gameplay`, `Podcast`, `News`, etc.) and fast-tracks verified musical signals (`- Topic` channels, `Official Audio`, `Lyrics`, `Visualizer`, `Live Session`, `OST`).
- **Tier 2 — Gemini Batch Classification:** Ambiguous entries are batched (50–100 per call) to classify `music` vs. `non_music`, `mood` (`chill`, `focus`, `energetic`, `melancholic`), and `language` (`vi`, `en`, `it`, `instrumental`), then persisted in `data/history_cache.json`.

### II. The Art of Pairwise Transition (`dj_engine.py`)
A true Maestro never speaks in a vacuum. Instead of isolated track intros, Gemini receives the sequential context **`(Track N) ➔ (Track N+1)`** and crafts a concise 1–2 sentence bridge (15–30 words, ~5–7.5s spoken) tagged by transition intent:
- `same_vibe` — Sustains the current emotional pulse.
- `mood_shift` — Guides a deliberate, graceful turn in energy or tone.
- `throwback` — Rekindles a cherished track you have played often or liked.
- `discovery` — Unveils an unfamiliar gem kindred to your taste profile.

### III. Clean Music Resolution & Voice Synthesis (`music_resolver.py`, `tts_engine.py`)
- **`music_resolver.py`** queries `ytmusicapi` (`filter="songs"`), prioritizing official `song` results and `- Topic` channels to minimize embed-blocking (`Error 150`), automatically skipping any `videoId` flagged as `embed_blocked`.
- **`tts_engine.py`** asynchronously synthesizes `.mp3` commentary via `edge-tts` (e.g., `en-US-AndrewNeural`, `vi-VN-NamMinhNeural`, `vi-VN-HoaiMyNeural`, `it-IT-DiegoNeural`) and automatically prunes audio files older than 20 minutes.

### IV. The `250ms` Live Acoustic Conductor (`player.js`)
```text
[PLAYING Track K] (Volume: 100%)
       │
       ▼  (250ms polling loop)
[Remaining <= 7.5s] ──► Dim YouTube volume: 100% ──► 22% (over 1.5s)
                           │
                           ▼
                    Play DJ Voiceover (<audio id="dj-voice-player">)
                           │
                           ├──► Mode A (Default): Wait for DJ finish ──► Cue Track K+1 (25% ──► 100%)
                           └──► Mode B (Early Cue): At 70% DJ audio ──► Cue Track K+1 (15% ──► 100%)
```
Built-in safeguards handle **Autoplay Unlock** (*"Start Broadcast"*), **early track endings / manual seeks**, and **YouTube IFrame embed errors (`100`, `101`, `150`)** by reporting blocked IDs to `/api/report-error` and advancing immediately.

---

## 🖼️ The Three-Chamber Stage (`frontend/index.html`)

| Chamber | Role in the Broadcast |
| :--- | :--- |
| **Header Bar** | Stylized waveform emblem, `MaestroPulse — AUTONOMOUS AI RADIO CONDUCTOR`, live service telemetry (`Gemini Cloud • edge-tts • YouTube Music`), taste library counter, and API Key / Takeout Import modal. |
| **Left — The Conductor's Desk** | Mood presets (`Chill`, `Focus`, `Energetic`, `Auto`, `Indie/Lofi`), DJ voice & language selector (English / Vietnamese / Italian / Bilingual), commentary frequency (`Every track` \| `Every 2 tracks` \| `Mood change only`), transition mode toggle, and Like/Skip stats. |
| **Center — The Grand Stage** | High-res Now Playing card, collapsible YouTube IFrame / ambient waveform view, real-time progress & transition indicator, glowing **Live DJ Commentary Box** with synchronized subtitles, `Play/Pause`, `♥ Like`, `⏭ Skip`, volume slider, and audio visualizer. |
| **Right — The Prepared Queue** | Next 4–5 prefetched movements with transition reasoning badges (e.g., `Same Vibe`, `Throwback`, `Discovery`) and green readiness seals confirming the DJ voiceover MP3 is already synthesized. |

---

## 🛠️ Tech Stack

- **Backend:** Python 3.10+, `Flask`, `flask-cors`, `python-dotenv`
- **AI & Discovery:** `google-genai` (Gemini Cloud API), `ytmusicapi`
- **Voice Synthesis:** `edge-tts` (Microsoft Edge Neural TTS)
- **Frontend:** Vanilla HTML5, CSS3 (Flexbox/Grid, CSS Variables, Glassmorphism), ES6+ JavaScript, YouTube IFrame Player API
- **Persistence:** Local JSON stores (`data/taste_db.json`, `data/history_cache.json`)

---

## 📁 Project Structure

> **Status:** Specification & Blueprint (`maestropulse-v0.md`). The layout below defines the planned implementation structure.

```text
MaestroPulse/
├── README.md                   # Project overview & quick-start guide
├── maestropulse-v0.md          # Full technical specification & blueprint
├── .env.example                # Environment template (GEMINI_API_KEY, PORT, ...)
├── .gitignore                  # Ignores .env, data/, static/dj_audio/, __pycache__/
├── requirements.txt            # Python dependencies
├── backend/
│   ├── __init__.py
│   ├── app.py                  # Flask entry point & REST API endpoints
│   ├── config.py               # App config, edge-tts voices, mood presets
│   ├── dj_engine.py            # Gemini API batching, JSON schema & fallback engine
│   ├── music_resolver.py       # ytmusicapi search & videoId verification
│   ├── tts_engine.py           # Async edge-tts synthesis & audio cleanup
│   └── taste_store.py          # Taste scoring, 2-tier Takeout filter & JSON store
├── frontend/
│   ├── index.html              # 3-column Renaissance × Modern interface
│   ├── css/
│   │   └── style.css           # Dark Obsidian, Gold & Electric Violet styling
│   └── js/
│       ├── api.js              # Backend REST client
│       ├── player.js           # YouTube IFrame & 250ms transition loop
│       └── app.js              # State management, queue & UI orchestration
└── data/                       # (Git-ignored) Local user taste & history cache
    ├── taste_db.json
    └── history_cache.json
```

---

## 🔌 Backend API Specification

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/status` | Check API key status, total tracks in `taste_db.json`, and active configuration. |
| `POST` | `/api/config` | Save Gemini API key, select `edge-tts` voice, DJ frequency, and transition mode (`mode_a` / `mode_b`). |
| `POST` | `/api/batch` | Generate and prefetch the next batch of 5 tracks with metadata, `videoId`, `dj_script`, and `dj_audio_url`. |
| `POST` | `/api/feedback` | Record `like` or `skip` feedback (with `elapsed_seconds`) to refine taste scoring. |
| `POST` | `/api/import-history` | Upload Google Takeout `watch-history.json` or raw track lists for 2-tier filtering. |
| `POST` | `/api/report-error` | Mark an unembeddable `videoId` as `embed_blocked: true` so it is never selected again. |

---

## 🚀 Quick Start

1. **Get a Free Gemini API Key**  
   Generate a free-tier key from [Google AI Studio](https://aistudio.google.com/).

2. **Install Dependencies & Configure Environment**
   ```bash
   pip install -r requirements.txt
   cp .env.example .env
   # Add your GEMINI_API_KEY to .env (or configure it directly in the UI)
   ```

3. **Start the Broadcast**
   ```bash
   python -m backend.app
   ```
   Open `http://127.0.0.1:5000` in your browser and click **Start Broadcast**.

### 🎙️ Optional: Ultra-Natural Human DJ Voice (ElevenLabs)

By default the Maestro speaks through free Microsoft Edge neural voices. For a far more human, radio-host timbre:

1. Create a free account at [elevenlabs.io](https://elevenlabs.io/) and copy your API key.
2. In MaestroPulse, open **Settings & Archive** ➔ paste it into **ElevenLabs API Key** ➔ **Save**.
3. In the left column, set **TTS Voice Model** to `Auto` or `ElevenLabs` and pick a voice (George, Sarah, Adam, Rachel, Liam).

> If the key is missing, invalid, or out of quota, the broadcast automatically falls back to Edge TTS—the show never goes silent.

### 📥 How to Import Your YouTube History (Google Takeout)

To personalize MaestroPulse with your real YouTube & YouTube Music listening history:

1. Visit [Google Takeout](https://takeout.google.com/) and click **Deselect all**.
2. Scroll down and check **YouTube and YouTube Music**.
3. Click **All YouTube data included** and keep only **history** checked.
4. Click **Multiple formats**, find **History**, and switch the format from `HTML` to **`JSON`** *(important—MaestroPulse reads JSON)*.
5. Create the export, download & unzip the archive, and locate `Takeout/YouTube and YouTube Music/history/watch-history.json`.
6. In MaestroPulse, click **Settings & Archive** (top-right) and upload `watch-history.json`—the two-tier filter will strip non-music videos and build your taste archive automatically.

> **Instant Alternative (5 Seconds):** Don't want to wait for a Takeout export? Open **Settings & Archive** and use **Quick Seed** to paste 3–5 favorite artists or `Artist - Song` lines!

---

## 🗺️ Implementation Roadmap

- **Phase 1 — Backend Core:** `requirements.txt`, `config.py`, `tts_engine.py`, `music_resolver.py`, and `dj_engine.py` with structured JSON output + fallback templates.
- **Phase 2 — Taste Store & REST API:** `taste_store.py` (2-tier Takeout filter + JSON persistence) and `app.py` serving both REST endpoints and static frontend assets.
- **Phase 3 — Three-Chamber UI & Conductor Loop:** `index.html`, `style.css` (Renaissance × Modern theme), and `player.js` (`250ms` transition engine + `onError` recovery).
- **Phase 4 — Polish & Packaging:** Background prefetch verification (`<= 2` queue threshold), automatic `dj_audio/` cleanup, and final setup verification.
