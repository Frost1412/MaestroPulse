/**
 * MaestroPulse Application Orchestrator (State, Queue, Prefetch & Bilingual UI)
 */
const I18N = {
  vi: {
    settings_btn: "Cài đặt & Lịch sử",
    mood_heading: "Tâm Trạng & Vibe",
    mood_auto: "Tự Do Theo Gu",
    mood_chill: "Chill Đêm Khuya",
    mood_focus: "Tập Trung Học Bài",
    mood_energetic: "Năng Lượng & Sôi Động",
    mood_indie: "Lofi / Indie",
    dj_voice_heading: "Giọng DJ & Ngôn Ngữ",
    tts_provider_label: "Model Giọng Đọc (TTS)",
    el_voice_label: "Giọng đọc ElevenLabs",
    voice_label: "Giọng đọc edge-tts (Dự phòng)",
    script_lang_label: "Ngôn ngữ lời dẫn",
    freq_heading: "Tần Suất DJ Nói",
    freq_every: "Mỗi bài",
    freq_two: "Cách 1 bài",
    freq_mood: "Đổi vibe",
    transition_heading: "Chế Độ Chuyển Cảnh",
    mode_a: "Nói xong mới vào bài mới",
    mode_b: "Bơm dần bài mới khi DJ nói (70%)",
    stats_heading: "Thống Kê Gu Nhạc",
    stat_liked: "Đã thích",
    stat_skipped: "Đã bỏ qua",
    stat_total: "Kho gu",
    overlay_title: "Sẵn Sàng Lên Sóng",
    overlay_desc: "Nhấn để mở khóa âm thanh trình duyệt và để MaestroPulse bắt đầu dẫn dắt đài phát thanh riêng của bạn.",
    start_broadcast: "Khởi động Đài DJ",
    toggle_video: "Hiện Video",
    hide_video: "Ẩn Video",
    waiting_artist: "Đang chờ tín hiệu mở màn...",
    dj_standby: "Đang chờ điểm chuyển cảnh",
    dj_speaking: "Maestro đang dẫn lời...",
    dj_welcome_script: "“Chào mừng bạn đến với MaestroPulse. Khi giai điệu hiện tại lắng xuống, tôi sẽ dẫn lối sang bản nhạc tiếp theo.”",
    btn_like: "Thích",
    btn_skip: "Skip bài",
    btn_dj_cue: "Chuyển cùng DJ",
    queue_heading: "Hàng Đợi Đã Bắt Cặp",
    queue_empty: "Hàng đợi sẽ tự động nạp 5 bài hát kèm lời dẫn...",
    modal_title: "Cài Đặt & Nhập Gu Nhạc",
    api_key_label: "Gemini Cloud API Key (Miễn phí tại Google AI Studio)",
    el_api_key_label: "ElevenLabs API Key (Giọng người thật tự nhiên — Free tại elevenlabs.io)",
    save_btn: "Lưu",
    seed_label: "Quick Seed (Nhập 3–5 nghệ sĩ hoặc bài hát, mỗi dòng 1 mục)",
    seed_btn: "Gieo Hạt Gu Nhạc",
    takeout_label: "Import Google Takeout (watch-history.json / search-history.json / .txt)",
    takeout_guide_title: "📖 Hướng dẫn lấy file lịch sử YouTube (Google Takeout)",
    takeout_step_1: "Truy cập takeout.google.com và bấm Bỏ chọn tất cả (Deselect all).",
    takeout_step_2: "Kéo xuống chọn YouTube và YouTube Music ➔ bấm Tất cả dữ liệu YouTube và chỉ giữ lại lịch sử (history).",
    takeout_step_3: "Bấm Nhiều định dạng (Multiple formats) ➔ đổi mục Lịch sử từ HTML sang JSON (rất quan trọng!).",
    takeout_step_4: "Tạo xuất dữ liệu, giải nén file tải về, vào Takeout/YouTube and YouTube Music/history/ và chọn watch-history.json để tải lên bên dưới.",
    import_btn: "Phân Tích & Lưu",
    dimming_cue: "Đang hạ nhạc cho DJ vào...",
    tracks_unit: "bài trong kho gu",
  },
  en: {
    settings_btn: "Settings & Archive",
    mood_heading: "Mood & Atmosphere",
    mood_auto: "Freeform Taste",
    mood_chill: "Late-Night Chill",
    mood_focus: "Deep Focus",
    mood_energetic: "Electric Energy",
    mood_indie: "Lofi / Indie",
    dj_voice_heading: "Maestro Voice & Tongue",
    tts_provider_label: "TTS Voice Model",
    el_voice_label: "ElevenLabs Voice",
    voice_label: "edge-tts Voice (Fallback)",
    script_lang_label: "Commentary Language",
    freq_heading: "Commentary Cadence",
    freq_every: "Every track",
    freq_two: "Every 2 tracks",
    freq_mood: "Mood shift",
    transition_heading: "Transition Choreography",
    mode_a: "Cue next track after Maestro finishes",
    mode_b: "Swell next track at 70% commentary",
    stats_heading: "Taste Telemetry",
    stat_liked: "Liked",
    stat_skipped: "Skipped",
    stat_total: "Archive",
    overlay_title: "Ready to Conduct",
    overlay_desc: "Click below to unlock browser audio and let MaestroPulse orchestrate your living radio salon.",
    start_broadcast: "Start Broadcast",
    toggle_video: "Show Video",
    hide_video: "Hide Video",
    waiting_artist: "Awaiting the opening movement...",
    dj_standby: "Standing by for transition cue",
    dj_speaking: "Maestro is speaking...",
    dj_welcome_script: "“Welcome to MaestroPulse. As each movement fades, I shall usher in the next.”",
    btn_like: "Like",
    btn_skip: "Skip",
    btn_dj_cue: "DJ Transition",
    queue_heading: "Paired Queue",
    queue_empty: "5 curated tracks with pre-rendered voiceovers will appear here...",
    modal_title: "Settings & Taste Import",
    api_key_label: "Gemini Cloud API Key (Free at Google AI Studio)",
    el_api_key_label: "ElevenLabs API Key (Natural Human Voice — Free at elevenlabs.io)",
    save_btn: "Save",
    seed_label: "Quick Seed (Enter 3–5 artists or tracks, one per line)",
    seed_btn: "Seed Taste Profile",
    takeout_label: "Import Google Takeout (watch-history.json / search-history.json / .txt)",
    takeout_guide_title: "📖 How to export your YouTube history (Google Takeout)",
    takeout_step_1: "Open takeout.google.com and click Deselect all.",
    takeout_step_2: "Scroll down to check YouTube and YouTube Music ➔ click All YouTube data included and keep only history.",
    takeout_step_3: "Click Multiple formats ➔ change History from HTML to JSON (important!).",
    takeout_step_4: "Export, unzip the archive, open Takeout/YouTube and YouTube Music/history/, and upload watch-history.json below.",
    import_btn: "Analyze & Store",
    dimming_cue: "Dimming stage for Maestro...",
    tracks_unit: "tracks in archive",
  },
};

const TRANSITION_LABELS = {
  same_vibe: { vi: "Giữ vibe", en: "Same Vibe" },
  mood_shift: { vi: "Đổi gió", en: "Mood Shift" },
  throwback: { vi: "Quen thuộc", en: "Throwback" },
  discovery: { vi: "Khám phá mới", en: "Discovery" },
};

const state = {
  uiLang: "vi",
  config: {
    mood: "auto",
    voice: "vi-VN-HoaiMyNeural",
    tts_provider: "auto",
    elevenlabs_voice_id: "JBFqnCBsd6RMkjVDRZzb",
    language: "vi",
    dj_frequency: "every_track",
    transition_mode: "mode_a",
    has_api_key: false,
    has_elevenlabs_key: false,
  },
  queue: [],
  currentItem: null,
  isPrefetching: false,
  prefetchPromise: null,
  lastStats: null,
  started: false,
  videoVisible: false,
  likedCurrent: false,
};

const els = {
  overlay: document.getElementById("broadcast-overlay"),
  startBtn: document.getElementById("start-broadcast-btn"),
  ttsProviderSelect: document.getElementById("tts-provider-select"),
  elVoiceWrap: document.getElementById("elevenlabs-voice-wrap"),
  elVoiceSelect: document.getElementById("el-voice-select"),
  voiceSelect: document.getElementById("voice-select"),
  scriptLangSelect: document.getElementById("script-lang-select"),
  queueList: document.getElementById("queue-list"),
  queueCount: document.getElementById("queue-count-pill"),
  npThumb: document.getElementById("np-thumbnail"),
  npTitle: document.getElementById("np-title"),
  npArtist: document.getElementById("np-artist"),
  npSourceBadge: document.getElementById("np-source-badge"),
  npTransitionBadge: document.getElementById("np-transition-badge"),
  npBpmBadge: document.getElementById("np-bpm-badge"),
  timeCurrent: document.getElementById("time-current"),
  timeTotal: document.getElementById("time-total"),
  transitionCue: document.getElementById("transition-cue"),
  progressFill: document.getElementById("progress-fill"),
  djBox: document.getElementById("dj-box"),
  djStatus: document.getElementById("dj-status-text"),
  djScript: document.getElementById("dj-script-text"),
  playPauseBtn: document.getElementById("play-pause-btn"),
  playPauseIcon: document.getElementById("play-pause-icon"),
  likeBtn: document.getElementById("like-btn"),
  skipBtn: document.getElementById("skip-btn"),
  djCueBtn: document.getElementById("dj-cue-btn"),
  volumeSlider: document.getElementById("volume-slider"),
  volReadout: document.getElementById("vol-readout"),
  visualizer: document.getElementById("visualizer"),
  ytWrap: document.getElementById("yt-frame-wrap"),
  toggleVideoBtn: document.getElementById("toggle-video-btn"),
  archiveText: document.getElementById("archive-count-text"),
  statLiked: document.getElementById("stat-liked"),
  statSkipped: document.getElementById("stat-skipped"),
  statTotal: document.getElementById("stat-total"),
  geminiDot: document.getElementById("gemini-dot"),
  modal: document.getElementById("settings-modal"),
  openSettingsBtn: document.getElementById("open-settings-btn"),
  closeSettingsBtn: document.getElementById("close-settings-btn"),
  apiKeyInput: document.getElementById("api-key-input"),
  apiKeyStatus: document.getElementById("api-key-status"),
  saveApiKeyBtn: document.getElementById("save-api-key-btn"),
  elApiKeyInput: document.getElementById("el-api-key-input"),
  elKeyStatus: document.getElementById("el-key-status"),
  saveElKeyBtn: document.getElementById("save-el-key-btn"),
  quickSeedInput: document.getElementById("quick-seed-input"),
  seedSubmitBtn: document.getElementById("seed-submit-btn"),
  takeoutFileInput: document.getElementById("takeout-file-input"),
  importFileBtn: document.getElementById("import-file-btn"),
  importStatus: document.getElementById("import-status"),
};

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function applyUiLanguage(lang) {
  state.uiLang = lang === "en" ? "en" : "vi";
  const dict = I18N[state.uiLang];

  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const id = node.id;
    // Preserve live track metadata & active DJ commentary once broadcast has started
    if (state.currentItem && (id === "np-artist" || id === "dj-script-text" || id === "dj-status-text")) {
      return;
    }
    const key = node.getAttribute("data-i18n");
    if (dict[key]) node.textContent = dict[key];
  });

  if (state.currentItem) {
    els.npTransitionBadge.textContent =
      (TRANSITION_LABELS[state.currentItem.transition_type] || TRANSITION_LABELS.same_vibe)[state.uiLang];
    els.djStatus.textContent = els.djBox.classList.contains("speaking")
      ? dict.dj_speaking
      : dict.dj_standby;
  }

  if (state.lastStats) {
    updateStatsUI(state.lastStats);
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.uiLang === state.uiLang);
  });

  els.toggleVideoBtn.textContent = state.videoVisible ? dict.hide_video : dict.toggle_video;
  renderQueue();
}

function updateStatsUI(stats) {
  if (!stats) return;
  state.lastStats = stats;
  const total = stats.total_tracks ?? 0;
  els.statTotal.textContent = total;
  els.statLiked.textContent = stats.liked_count ?? 0;
  els.statSkipped.textContent = stats.skipped_count ?? 0;
  els.archiveText.textContent = `${total.toLocaleString()} ${I18N[state.uiLang].tracks_unit}`;
}

function renderQueue() {
  els.queueCount.textContent = state.queue.length;
  if (state.queue.length === 0) {
    els.queueList.innerHTML = `<p class="queue-empty">${I18N[state.uiLang].queue_empty}</p>`;
    return;
  }

  els.queueList.innerHTML = state.queue
    .map((item, idx) => {
      const t = item.track;
      const reasonObj = TRANSITION_LABELS[item.transition_type] || TRANSITION_LABELS.same_vibe;
      const reasonText = reasonObj[state.uiLang];
      const dotClass = item.dj_audio_url ? "audio-ready-dot" : "audio-ready-dot silent";
      const bpmTag = t.bpm
        ? `<span class="queue-duration">• ~${t.bpm} BPM</span>`
        : "";
      return `
        <div class="queue-item clickable" data-queue-idx="${idx}" title="Click to play">
          <img class="queue-thumb" src="${t.thumbnail}" alt="" />
          <div class="queue-info">
            <div class="queue-title">${escapeHtml(t.title)}</div>
            <div class="queue-artist">${escapeHtml(t.artist)}</div>
            <div class="queue-meta-row">
              <span class="queue-reason">${reasonText}</span>
              <span class="queue-duration">${t.duration || ""}</span>
              ${bpmTag}
            </div>
          </div>
          <span class="${dotClass}" title="${item.dj_audio_url ? "DJ audio ready" : "No DJ cue"}"></span>
        </div>
      `;
    })
    .join("");

  els.queueList.querySelectorAll(".queue-item[data-queue-idx]").forEach((node) => {
    node.addEventListener("click", () => {
      const idx = Number(node.dataset.queueIdx);
      if (Number.isNaN(idx) || idx < 0 || idx >= state.queue.length) return;
      const [picked] = state.queue.splice(idx, 1);
      renderQueue();
      runLookaheadPreflight();
      if (state.queue.length <= 2) prefetchQueueIfNeeded();
      player.cancelTransition();
      player.playOpeningBroadcast(picked);
    });
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const bpmEngine = new BpmAndPreflightEngine({
  onPrunedTrack(videoId) {
    MaestroAPI.reportError(videoId);
  },
});

let _preloadedAudioUrl = null;
function preloadNextDjAudio() {
  const nextUrl = state.queue[0]?.dj_audio_url;
  if (!nextUrl || nextUrl === _preloadedAudioUrl) return;
  _preloadedAudioUrl = nextUrl;
  const pre = new Audio();
  pre.preload = "auto";
  pre.src = nextUrl;
}

function runLookaheadPreflight() {
  preloadNextDjAudio();
  bpmEngine.preflightQueueLookahead(state.queue, 2).then((mutated) => {
    if (mutated || state.queue.some((q) => q.track && q.track.bpm)) {
      renderQueue();
      preloadNextDjAudio();
    }
    if (state.started && state.queue.length <= 3) {
      prefetchQueueIfNeeded();
    }
  });
}

async function prefetchQueueIfNeeded(force = false) {
  if (state.isPrefetching && state.prefetchPromise) {
    return state.prefetchPromise;
  }
  if (!force && state.queue.length > 3) return;

  state.isPrefetching = true;
  state.prefetchPromise = (async () => {
    try {
      const excludeTitles = [];
      if (state.currentItem?.track?.title) excludeTitles.push(state.currentItem.track.title);
      state.queue.forEach((q) => excludeTitles.push(q.track.title));

      const data = await MaestroAPI.fetchBatch({
        mood: state.config.mood,
        language: state.config.language,
        voice: state.config.voice,
        ttsProvider: state.config.tts_provider,
        elevenlabsVoiceId: state.config.elevenlabs_voice_id,
        djFrequency: state.config.dj_frequency,
        currentTrack: state.currentItem ? state.currentItem.track : null,
        excludeTitles,
      });

      if (Array.isArray(data.items) && data.items.length > 0) {
        const seenIds = new Set(state.queue.map((q) => q.track?.video_id).filter(Boolean));
        if (state.currentItem?.track?.video_id) seenIds.add(state.currentItem.track.video_id);
        const seenTitles = new Set(
          state.queue.map((q) => (q.track?.title || "").trim().toLowerCase()).filter(Boolean)
        );
        if (state.currentItem?.track?.title) {
          seenTitles.add(state.currentItem.track.title.trim().toLowerCase());
        }

        const uniqueItems = data.items.filter((it) => {
          const vid = it.track?.video_id;
          const titleKey = (it.track?.title || "").trim().toLowerCase();
          if (!vid || seenIds.has(vid) || (titleKey && seenTitles.has(titleKey))) {
            return false;
          }
          seenIds.add(vid);
          if (titleKey) seenTitles.add(titleKey);
          return true;
        });

        state.queue.push(...uniqueItems);
        els.npSourceBadge.textContent =
          data.source === "fallback" ? "FALLBACK ARCHIVE" : `AI • ${data.source.toUpperCase()}`;
        renderQueue();
        runLookaheadPreflight();
      }
    } catch (err) {
      console.error("Prefetch error:", err);
    } finally {
      state.isPrefetching = false;
      state.prefetchPromise = null;
    }
  })();

  return state.prefetchPromise;
}

function consumeNextTrack() {
  if (state.queue.length === 0) return null;
  const next = state.queue.shift();
  renderQueue();
  runLookaheadPreflight();
  if (state.queue.length <= 3) {
    prefetchQueueIfNeeded();
  }
  return next;
}

/**
 * Play the next queued track right now (used by skip, error recovery and an empty queue).
 * If the queue is empty it waits for a fresh batch. Guarded so overlapping calls
 * (double-click on Skip, error + empty-queue at once) can never skip two tracks.
 */
let advancing = false;
async function playNextNow({ keepTransition = false } = {}) {
  if (advancing) return;
  advancing = true;
  try {
    let next = consumeNextTrack();
    if (!next) {
      await prefetchQueueIfNeeded(true);
      next = consumeNextTrack();
    }
    if (next) {
      const startVol = keepTransition ? Math.min(20, player.masterVolume) : null;
      player.playTrack(next, startVol, keepTransition);
    }
  } finally {
    advancing = false;
  }
}

const player = new MaestroPlayer({
  onTrackStarted(item) {
    state.currentItem = item;
    state.likedCurrent = false;
    els.likeBtn.classList.remove("liked");

    const t = item.track;
    els.npThumb.src = t.thumbnail;
    els.npTitle.textContent = t.title;
    els.npArtist.textContent = t.artist;
    els.npTransitionBadge.textContent =
      (TRANSITION_LABELS[item.transition_type] || TRANSITION_LABELS.same_vibe)[state.uiLang];
    if (t.bpm) {
      els.npBpmBadge.textContent = `~${t.bpm} BPM`;
      els.npBpmBadge.classList.remove("hidden");
    } else {
      els.npBpmBadge.classList.add("hidden");
    }

    if (item.dj_script) {
      els.djScript.textContent = `“${item.dj_script}”`;
    }
    els.transitionCue.textContent = "";

    MaestroAPI.sendFeedback({
      videoId: t.video_id,
      action: "played",
      title: t.title,
      artist: t.artist,
      mood: state.config.mood,
      language: state.config.language,
    }).catch(() => {});
  },

  peekNextTrack() {
    return state.queue.length > 0 ? state.queue[0] : null;
  },

  consumeNextTrack() {
    return consumeNextTrack();
  },

  onProgress(current, duration, remaining, isTransitioning) {
    els.timeCurrent.textContent = formatTime(current);
    els.timeTotal.textContent = formatTime(duration);
    const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
    els.progressFill.style.width = `${pct}%`;

    if (isTransitioning) {
      els.transitionCue.textContent = I18N[state.uiLang].dimming_cue;
    } else if (remaining <= 15 && remaining > 7.5) {
      els.transitionCue.textContent = `${Math.ceil(remaining - 7.5)}s`;
    } else {
      els.transitionCue.textContent = "";
    }
  },

  onDjSpeakStart(nextItem) {
    els.djBox.classList.add("speaking");
    els.djStatus.textContent = I18N[state.uiLang].dj_speaking;
    if (nextItem.dj_script) {
      els.djScript.textContent = `“${nextItem.dj_script}”`;
    }
  },

  onDjSpeakEnd() {
    els.djBox.classList.remove("speaking");
    els.djStatus.textContent = I18N[state.uiLang].dj_standby;
  },

  onVolumeChange(vol, isDimming) {
    els.volReadout.textContent = isDimming ? `${vol}% 🎙` : `${vol}%`;
  },

  onPlayStateChange(isPlaying) {
    els.playPauseIcon.textContent = isPlaying ? "⏸" : "▶";
    els.visualizer.classList.toggle("active", isPlaying);
  },

  onVideoError(badVideoId, _code, keepDjSpeaking = false) {
    if (badVideoId) {
      MaestroAPI.reportError(badVideoId);
    }
    const keepTransition = Boolean(keepDjSpeaking);
    const startVol = keepTransition ? Math.min(20, player.masterVolume) : null;

    // Same song, different upload: retry an alternate before giving up on the track.
    const cur = state.currentItem;
    if (cur && cur.track.video_id === badVideoId && cur.track.alternates?.length) {
      cur.track.video_id = cur.track.alternates.shift();
      player.playTrack(cur, startVol, keepTransition);
      return;
    }
    playNextNow({ keepTransition });
  },

  onQueueEmpty() {
    // Queue ran dry right when a transition was due: wait for a batch, then continue.
    if (state.started) playNextNow();
  },
});

async function bootstrap() {
  applyUiLanguage("vi");
  player.initYouTube();

  try {
    const status = await MaestroAPI.getStatus();
    state.config = { ...state.config, ...status.config };
    updateStatsUI(status);

    els.geminiDot.classList.toggle("warn", !status.has_api_key);
    els.apiKeyStatus.textContent = status.has_api_key
      ? `API Key active (${status.config.api_key_masked})`
      : "No API Key set — running in Resilient Fallback mode.";
    els.elKeyStatus.textContent = status.has_elevenlabs_key
      ? `ElevenLabs Key active (${status.config.elevenlabs_key_masked})`
      : "No ElevenLabs Key — using free edge-tts fallback.";

    els.voiceSelect.innerHTML = (status.voices || [])
      .map((v) => `<option value="${v.id}">${v.label}</option>`)
      .join("");
    els.elVoiceSelect.innerHTML = (status.elevenlabs_voices || [])
      .map((v) => `<option value="${v.id}">${v.label}</option>`)
      .join("");

    els.ttsProviderSelect.value = state.config.tts_provider || "auto";
    els.elVoiceSelect.value = state.config.elevenlabs_voice_id || "JBFqnCBsd6RMkjVDRZzb";
    els.voiceSelect.value = state.config.voice;
    els.scriptLangSelect.value = state.config.language;
    syncElevenLabsVisibility();
    player.setTransitionMode(state.config.transition_mode);
    syncControlSelections();
  } catch (err) {
    console.error("Bootstrap error:", err);
  }
}

function syncElevenLabsVisibility() {
  const provider = state.config.tts_provider || "auto";
  const showEl = provider === "elevenlabs" || (provider === "auto" && state.config.has_elevenlabs_key);
  els.elVoiceWrap.classList.toggle("hidden", !showEl);
}

function syncControlSelections() {
  document.querySelectorAll(".mood-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mood === state.config.mood);
  });
  document.querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.freq === state.config.dj_frequency);
  });
  document.querySelectorAll(".mode-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === state.config.transition_mode);
  });
}

async function persistConfig(updates) {
  state.config = { ...state.config, ...updates };
  const res = await MaestroAPI.saveConfig(updates);
  if (res.config) {
    state.config = { ...state.config, ...res.config };
    els.geminiDot.classList.toggle("warn", !res.config.has_api_key);
  }
}

// Event Listeners
els.startBtn.addEventListener("click", async () => {
  player.unlockAudio();
  els.overlay.classList.add("hidden");
  state.started = true;

  await prefetchQueueIfNeeded(true);
  const first = consumeNextTrack();
  if (first) {
    player.playOpeningBroadcast(first);
  }
});

els.playPauseBtn.addEventListener("click", () => player.togglePlayPause());

els.likeBtn.addEventListener("click", async () => {
  if (!state.currentItem) return;
  const t = state.currentItem.track;
  state.likedCurrent = true;
  els.likeBtn.classList.add("liked");
  const res = await MaestroAPI.sendFeedback({
    videoId: t.video_id,
    action: "like",
    elapsedSeconds: player.getElapsedSeconds(),
    title: t.title,
    artist: t.artist,
    mood: state.config.mood,
    language: state.config.language,
  });
  updateStatsUI(res.stats);
});

els.skipBtn.addEventListener("click", () => {
  if (!state.currentItem || advancing) return;
  const t = state.currentItem.track;
  const elapsed = player.getElapsedSeconds();

  // Stop any DJ voice / transition immediately, then move on without waiting on the network.
  player.cancelTransition();
  playNextNow();

  MaestroAPI.sendFeedback({
    videoId: t.video_id,
    action: "skip",
    elapsedSeconds: elapsed,
    title: t.title,
    artist: t.artist,
    mood: state.config.mood,
    language: state.config.language,
  })
    .then((res) => updateStatsUI(res.stats))
    .catch(() => {});
});

els.djCueBtn.addEventListener("click", async () => {
  if (!state.started) return;
  if (state.queue.length === 0) {
    await prefetchQueueIfNeeded(true);
  }
  if (state.queue.length > 0) {
    player.triggerTransitionNow();
  }
});

els.volumeSlider.addEventListener("input", (e) => {
  player.setMasterVolume(e.target.value);
});

els.toggleVideoBtn.addEventListener("click", () => {
  state.videoVisible = !state.videoVisible;
  els.ytWrap.classList.toggle("collapsed", !state.videoVisible);
  els.toggleVideoBtn.textContent = state.videoVisible
    ? I18N[state.uiLang].hide_video
    : I18N[state.uiLang].toggle_video;
});

document.querySelectorAll(".lang-btn").forEach((btn) => {
  btn.addEventListener("click", () => applyUiLanguage(btn.dataset.uiLang));
});

document.querySelectorAll(".mood-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    await persistConfig({ mood: btn.dataset.mood });
    syncControlSelections();
    state.queue = [];
    renderQueue();
    await prefetchQueueIfNeeded(true);
  });
});

const DEFAULT_VOICE_BY_LANG = {
  vi: "vi-VN-HoaiMyNeural",
  en: "en-US-AvaNeural",
  it: "it-IT-ElsaNeural",
  bilingual: "vi-VN-HoaiMyNeural",
};

els.ttsProviderSelect.addEventListener("change", async (e) => {
  await persistConfig({ tts_provider: e.target.value });
  syncElevenLabsVisibility();
  if (state.started) {
    state.queue = [];
    renderQueue();
    await prefetchQueueIfNeeded(true);
  }
});

els.elVoiceSelect.addEventListener("change", async (e) => {
  await persistConfig({ elevenlabs_voice_id: e.target.value });
  if (state.started) {
    state.queue = [];
    renderQueue();
    await prefetchQueueIfNeeded(true);
  }
});

els.voiceSelect.addEventListener("change", async (e) => {
  await persistConfig({ voice: e.target.value });
  if (state.started) {
    state.queue = [];
    renderQueue();
    await prefetchQueueIfNeeded(true);
  }
});
els.scriptLangSelect.addEventListener("change", async (e) => {
  const lang = e.target.value;
  const matchedVoice = DEFAULT_VOICE_BY_LANG[lang] || state.config.voice;
  els.voiceSelect.value = matchedVoice;
  await persistConfig({ language: lang, voice: matchedVoice });
  if (state.started) {
    state.queue = [];
    renderQueue();
    await prefetchQueueIfNeeded(true);
  }
});

document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    await persistConfig({ dj_frequency: btn.dataset.freq });
    syncControlSelections();
  });
});

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    await persistConfig({ transition_mode: btn.dataset.mode });
    player.setTransitionMode(btn.dataset.mode);
    syncControlSelections();
  });
});

// Settings Modal
els.openSettingsBtn.addEventListener("click", () => els.modal.classList.remove("hidden"));
els.closeSettingsBtn.addEventListener("click", () => els.modal.classList.add("hidden"));
els.modal.addEventListener("click", (e) => {
  if (e.target === els.modal) els.modal.classList.add("hidden");
});

els.saveApiKeyBtn.addEventListener("click", async () => {
  const key = els.apiKeyInput.value.trim();
  const res = await MaestroAPI.saveConfig({ api_key: key });
  state.config = { ...state.config, ...res.config };
  els.geminiDot.classList.toggle("warn", !res.config.has_api_key);
  els.apiKeyStatus.textContent = res.config.has_api_key
    ? `Saved! (${res.config.api_key_masked})`
    : "API Key cleared.";
  els.apiKeyInput.value = "";
});

els.saveElKeyBtn.addEventListener("click", async () => {
  const key = els.elApiKeyInput.value.trim();
  const res = await MaestroAPI.saveConfig({ elevenlabs_api_key: key });
  state.config = { ...state.config, ...res.config };
  syncElevenLabsVisibility();
  els.elKeyStatus.textContent = res.config.has_elevenlabs_key
    ? `Saved! (${res.config.elevenlabs_key_masked})`
    : "ElevenLabs Key cleared — using edge-tts.";
  els.elApiKeyInput.value = "";
  if (state.started) {
    state.queue = [];
    renderQueue();
    await prefetchQueueIfNeeded(true);
  }
});

els.seedSubmitBtn.addEventListener("click", async () => {
  const lines = els.quickSeedInput.value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return;
  const res = await MaestroAPI.importSeeds(lines, state.config.mood);
  updateStatsUI(res.stats);
  els.importStatus.textContent = `Seeded ${res.summary.music_added} entries into your archive.`;
  els.quickSeedInput.value = "";
});

els.importFileBtn.addEventListener("click", async () => {
  const file = els.takeoutFileInput.files[0];
  if (!file) return;
  els.importStatus.textContent = "Analyzing archive...";
  const res = await MaestroAPI.importFile(file);
  updateStatsUI(res.stats);
  els.importStatus.textContent = `Processed ${res.summary.total_processed} items • Added ${res.summary.music_added} tracks (Filtered ${res.summary.non_music_filtered} non-music).`;
});

bootstrap();
