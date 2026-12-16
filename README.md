<div align="center">

# ✦ MAESTROPULSE ✦

### *Autonomous Renaissance × Modern AI Radio Conductor*

**An autonomous, Renaissance-inspired AI radio conductor engineered for listeners who crave a living broadcast—without heavy local models or subscription walls.**

[![Architecture](https://img.shields.io/badge/Architecture-Zero%20Local%20LLM-d4af37?style=for-the-badge)]()
[![Languages](https://img.shields.io/badge/Primary%20Languages-English%20%7C%20Ti%E1%BA%BFng%20Vi%E1%BB%87t-7c3aed?style=for-the-badge)]()
[![AI Brain](https://img.shields.io/badge/AI%20Brain-Google%20Gemini%20Cloud-1f2937?style=for-the-badge)]()
[![Voice](https://img.shields.io/badge/Voice-Microsoft%20Edge%20TTS-1f2937?style=for-the-badge)]()

</div>

---

## 🏛️ Aesthetic & Vision: Renaissance × Modern

**MaestroPulse** fuses the opulent, ceremonial grandeur of the **Renaissance** with the razor-sharp precision of **modern acoustic engineering**:

- **Gilded Classical Poise:** Inspired by the *Maestro di Cappella*—an orchestrator who reads the room, shapes emotional arcs, and introduces every movement with eloquence rather than robotic *"Up next..."* announcements.
- **Obsidian & Gold Telemetry:** A 3-column dark-obsidian interface (`Dark Obsidian`) accented with **Renaissance Gold**, **Electric Violet**, and subtle glassmorphism—blending gallery-grade elegance with real-time `250ms` playback telemetry.
- **Bilingual at Heart:** Built primarily for **English** and **Vietnamese** (`en` / `vi`), with seamless bilingual commentary (`bilingual`) and optional Italian (`it`) voice synthesis for language immersion.

---

## ⚡ Core Architectural Principles

1. **Zero Local LLM Bloat**  
   No local weights, no Ollama, no GPU requirements. All semantic reasoning, taste profiling, and transition scripting run on the **Google Gemini Cloud API** (`google-genai`, targeting `gemini-2.5-flash` / `gemini-2.0-flash` free tier with structured JSON schemas).
2. **Zero Offline Music Library**  
   No local MP3 hoarding or manual folder curation. Tracks are discovered via `ytmusicapi` and streamed directly through the **YouTube IFrame Player API**.
3. **Prefetch & Batching First (`0ms` Transition Latency)**  
   Gemini curates sequences in batches (`batch_size = 5`) and `edge-tts` pre-renders DJ voiceovers in the background while the current track plays. When the queue drops to `<= 2` tracks, the next batch is prefetched automatically.
4. **Resilient Fallback Engine**  
   If Gemini hits a rate limit (`429`), timeout, or malformed response, the backend seamlessly draws from your local `taste_db.json` and pairs tracks using **30+ curated transition templates** so the broadcast never goes silent.

---

## 🎼 How the Broadcast Works

### 1. Two-Tier Taste & History Pipeline (`taste_store.py`)
Start in seconds via **Google Takeout** (`watch-history.json` / `search-history.json`), **Quick Seed** (3–5 favorite artists/tracks), or **Guest Mode** (pick a mood preset):
- **Tier 1 — Rule-Based Pre-Filter (`0ms`):** Immediately discards non-music noise (`Review`, `Unboxing`, `Tutorial`, `Vlog`, `Gameplay`, `Podcast`, `News`, etc.) and fast-tracks verified music signals (`- Topic` channels, `Official Audio`, `Lyrics`, `Visualizer`, `Live Session`, `OST`).
- **Tier 2 — Gemini Batch Classification:** Ambiguous items are batched (50–100 per call) to classify `music` vs. `non_music`, `mood` (`chill`, `focus`, `energetic`, `melancholic`), and `language` (`vi`, `en`, `it`, `instrumental`), then cached in `data/history_cache.json`.

### 2. Pairwise DJ Scripting (`dj_engine.py`)
Instead of isolated track intros, Gemini receives the sequential context **`(Track N) ➔ (Track N+1)`** and crafts a 1–2 sentence script (15–30 words, ~5–7.5 seconds spoken) tagged by transition intent:
- `same_vibe` — Sustains the current emotional pulse.
- `mood_shift` — Guides an intentional shift in energy or tone.
- `throwback` — Revisits a track you have played often or liked.
- `discovery` — Introduces a fresh track aligned with your taste profile.

### 3. Clean Music Resolution & Voice Synthesis (`music_resolver.py`, `tts_engine.py`)
- **`music_resolver.py`** queries `ytmusicapi` (`filter="songs"`), prioritizing official `song` results and `- Topic` channels to minimize embed-blocking (`Error 150`), automatically skipping any `videoId` flagged as `embed_blocked`.
- **`tts_engine.py`** asynchronously synthesizes `.mp3` commentary via `edge-tts` (e.g., `en-US-AndrewNeural`, `vi-VN-NamMinhNeural`, `vi-VN-HoaiMyNeural`, `it-IT-DiegoNeural`) and prunes audio files older than 20 minutes.

### 4. The `250ms` Precision Conductor Loop (`player.js`)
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
Built-in safeguards handle **Autoplay Unlock** ("Start Broadcast"), **early track endings / manual seeks**, and **YouTube IFrame embed errors (`100`, `101`, `150`)** by reporting blocked IDs to `/api/report-error` and advancing immediately.

---

## 🖥️ The 3-Column Interface

| Zone | Responsibilities |
| :--- | :--- |
| **Header Bar** | Stylized waveform emblem, `MaestroPulse — AUTONOMOUS AI RADIO CONDUCTOR`, live service status (`Gemini Cloud • edge-tts • YouTube Music`), taste library counter, and API Key / Takeout Import modal. |
| **Left Column** *(Controls & Vibe)* | Mood presets (`Chill`, `Focus`, `Energetic`, `Auto`, `Indie/Lofi`), DJ voice & language selector (English / Vietnamese / Italian / Bilingual), commentary frequency (`Every track` \| `Every 2 tracks` \| `Mood change only`), transition mode toggle, and Like/Skip stats. |
| **Center Stage** *(Main Stage)* | High-res Now Playing card, collapsible YouTube IFrame / waveform view, real-time progress & transition indicator, glowing **Live DJ Commentary Box** with synchronized subtitles, `Play/Pause`, `♥ Like`, `⏭ Skip`, volume slider, and audio visualizer. |
| **Right Column** *(Paired Queue)* | Next 4–5 prefetched tracks with transition badges (e.g., `Same Vibe`, `Throwback`, `Discovery`) and green readiness indicators confirming the DJ voiceover MP3 is already synthesized. |

---

## 🛠️ Tech Stack

- **Backend:** Python 3.10+, `Flask`, `flask-cors`, `python-dotenv`
- **AI & Discovery:** `google-genai` (Gemini Cloud API), `ytmusicapi`
- **Voice Synthesis:** `edge-tts` (Microsoft Edge Neural TTS)
- **Frontend:** Vanilla HTML5, CSS3 (Flexbox/Grid, CSS Variables, Glassmorphism), ES6+ JavaScript, YouTube IFrame Player API
- **Persistence:** Local JSON stores (`data/taste_db.json`, `data/history_cache.json`)

---

## 📁 Project Structure

> **Status:** Specification & Blueprint (`maestropulse-v0.md`). The target layout below defines the planned implementation structure.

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

## 🚀 Quick Start (Once Implemented)

1. **Get a Free Gemini API Key**  
   Generate a free-tier key from [Google AI Studio](https://aistudio.google.com/). *(Optional: export your YouTube `watch-history.json` via [Google Takeout](https://takeout.google.com/) for instant personalization.)*

2. **Install Dependencies & Configure Environment**
   ```bash
   pip install -r requirements.txt
   cp .env.example .env
   # Add your GEMINI_API_KEY to .env (or configure it directly in the UI)
   ```

3. **Start the Broadcast**
   ```bash
   python backend/app.py
   ```
   Open `http://127.0.0.1:5000` in your browser and click **Start Broadcast**.

---

## 🗺️ Implementation Roadmap

- **Phase 1 — Backend Core:** `requirements.txt`, `config.py`, `tts_engine.py`, `music_resolver.py`, and `dj_engine.py` with structured JSON output + fallback templates.
- **Phase 2 — Taste Store & REST API:** `taste_store.py` (2-tier Takeout filter + JSON persistence) and `app.py` serving both REST endpoints and static frontend assets.
- **Phase 3 — 3-Column UI & Conductor Loop:** `index.html`, `style.css` (Renaissance × Modern theme), and `player.js` (`250ms` transition engine + `onError` recovery).
- **Phase 4 — Polish & Packaging:** Background prefetch verification (`<= 2` queue threshold), automatic `dj_audio/` cleanup, and final setup verification.
