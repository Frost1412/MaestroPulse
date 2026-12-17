/**
 * MaestroPulse BPM Engine, Media Preflight & Immediate Queue Pruning
 *
 * - Caches BPM in memory (Map) and persistent storage (localStorage) by trackId.
 * - Reuses a single AudioContext safely (no resource leak).
 * - Slices the middle 36s (30-45s) of decoded audio before Web Worker analysis.
 * - Normalizes half/double-time BPM into [70, 175] for accurate DJ transitions.
 * - Preflights only the next 1-2 lookahead tracks and immediately prunes broken media.
 */
const BPM_CACHE_STORAGE_KEY = "maestropulse_bpm_cache_v1";
const BPM_MIN = 70;
const BPM_MAX = 175;
const SLICE_SECONDS = 36; // Middle 30-45s window

const MOOD_FALLBACK_BPM = {
  focus: 76,
  chill: 84,
  indie: 96,
  auto: 105,
  energetic: 126,
};

class BpmAndPreflightEngine {
  constructor({ onPrunedTrack } = {}) {
    this.memoryCache = new Map();
    this.inflight = new Map();
    this.onPrunedTrack = onPrunedTrack || null;
    this.audioCtx = null;
    this.worker = null;
    this.workerSeq = 0;
    this.workerPending = new Map();

    this._loadPersistentCache();
    this._initWorker();
  }

  // ----------------------------------------------------------- Normalization

  /**
   * Normalize BPM into [70, 175] using 0.5x / 2x octaves so 70 and 140 align.
   */
  normalizeBpm(bpm) {
    if (!Number.isFinite(bpm) || bpm <= 0) return null;
    let val = bpm;
    while (val < BPM_MIN) val *= 2;
    while (val > BPM_MAX) val /= 2;
    return Math.round(val);
  }

  /**
   * Minimum octave-aware distance between two BPMs (e.g., 70 vs 140 -> 0).
   */
  bpmDistance(bpmA, bpmB) {
    const a = this.normalizeBpm(bpmA);
    const b = this.normalizeBpm(bpmB);
    if (a === null || b === null) return Infinity;
    const candidates = [Math.abs(a - b), Math.abs(a * 2 - b), Math.abs(a - b * 2)];
    return Math.min(...candidates);
  }

  estimateMoodBpm(mood = "auto") {
    return MOOD_FALLBACK_BPM[mood] || MOOD_FALLBACK_BPM.auto;
  }

  // ------------------------------------------------------------------- Cache

  _loadPersistentCache() {
    try {
      const raw = localStorage.getItem(BPM_CACHE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        for (const [id, entry] of Object.entries(parsed)) {
          if (entry && Number.isFinite(entry.bpm)) {
            this.memoryCache.set(id, entry);
          }
        }
      }
    } catch (_) {
      /* ignore storage errors */
    }
  }

  _savePersistentCache() {
    try {
      const obj = Object.fromEntries(this.memoryCache.entries());
      localStorage.setItem(BPM_CACHE_STORAGE_KEY, JSON.stringify(obj));
    } catch (_) {
      /* ignore quota errors */
    }
  }

  getCachedBpm(trackId) {
    if (!trackId) return null;
    return this.memoryCache.get(trackId) || null;
  }

  setCachedBpm(trackId, bpm, source = "audio") {
    if (!trackId || !Number.isFinite(bpm)) return null;
    const normalized = this.normalizeBpm(bpm);
    const entry = { bpm: normalized, source, updatedAt: Date.now() };
    this.memoryCache.set(trackId, entry);
    this._savePersistentCache();
    return entry;
  }

  // ------------------------------------------------------------ AudioContext

  _getAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!this.audioCtx || this.audioCtx.state === "closed") {
      this.audioCtx = new Ctx();
    }
    return this.audioCtx;
  }

  async dispose() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.audioCtx && this.audioCtx.state !== "closed") {
      await this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  // -------------------------------------------------------------- Web Worker

  _initWorker() {
    if (typeof Worker === "undefined") return;
    try {
      this.worker = new Worker("/js/bpm_worker.js");
      this.worker.onmessage = (event) => {
        const { id, bpm, error } = event.data || {};
        const resolver = this.workerPending.get(id);
        if (!resolver) return;
        this.workerPending.delete(id);
        if (error || !bpm) resolver.reject(new Error(error || "bpm_failed"));
        else resolver.resolve(bpm);
      };
      this.worker.onerror = () => {
        for (const resolver of this.workerPending.values()) {
          resolver.reject(new Error("worker_error"));
        }
        this.workerPending.clear();
      };
    } catch (_) {
      this.worker = null;
    }
  }

  _runInWorker(channelData, sampleRate) {
    if (!this.worker) {
      return Promise.reject(new Error("no_worker"));
    }
    const id = ++this.workerSeq;
    return new Promise((resolve, reject) => {
      this.workerPending.set(id, { resolve, reject });
      // Transfer buffer for zero-copy overhead
      this.worker.postMessage({ id, channelData, sampleRate }, [channelData.buffer]);
    });
  }

  /**
   * Slice the middle 30-45s of an AudioBuffer and downmix to mono Float32Array.
   */
  sliceMiddleSegment(audioBuffer, sliceSeconds = SLICE_SECONDS) {
    const duration = audioBuffer.duration || 0;
    const sampleRate = audioBuffer.sampleRate;
    const totalSamples = audioBuffer.length;
    if (duration <= 0 || totalSamples <= 0) {
      throw new Error("invalid_audio_duration");
    }

    const windowSamples = Math.min(totalSamples, Math.floor(sliceSeconds * sampleRate));
    const startSample =
      duration > sliceSeconds + 4
        ? Math.floor((totalSamples - windowSamples) / 2)
        : 0;

    const mono = new Float32Array(windowSamples);
    const numChannels = audioBuffer.numberOfChannels || 1;
    for (let ch = 0; ch < numChannels; ch += 1) {
      const chData = audioBuffer.getChannelData(ch);
      for (let i = 0; i < windowSamples; i += 1) {
        mono[i] += chData[startSample + i] / numChannels;
      }
    }
    return { channelData: mono, sampleRate };
  }

  /**
   * Fetch, decode, slice middle 36s, and compute BPM in Web Worker for CORS-enabled audio URLs.
   */
  async analyzeAudioUrl(trackId, audioUrl) {
    const cached = this.getCachedBpm(trackId);
    if (cached) return cached;
    if (this.inflight.has(trackId)) return this.inflight.get(trackId);

    const task = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const resp = await fetch(audioUrl, { mode: "cors", signal: controller.signal });
        if (!resp.ok) throw new Error(`http_${resp.status}`);
        const buf = await resp.arrayBuffer();
        if (!buf || buf.byteLength < 1024) throw new Error("empty_stream");

        const ctx = this._getAudioContext();
        if (!ctx) throw new Error("no_audiocontext");
        const audioBuffer = await ctx.decodeAudioData(buf);
        const { channelData, sampleRate } = this.sliceMiddleSegment(audioBuffer, SLICE_SECONDS);

        const rawBpm = await this._runInWorker(channelData, sampleRate);
        return this.setCachedBpm(trackId, rawBpm, "audio_worker");
      } finally {
        clearTimeout(timer);
        this.inflight.delete(trackId);
      }
    })();

    this.inflight.set(trackId, task);
    return task;
  }

  // ------------------------------------------------ Preflight & Lookahead (1-2)

  /**
   * Verify YouTube video availability via oEmbed (catches deleted/401/403/404).
   */
  async checkYouTubePreflight(videoId) {
    if (!videoId) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(
        videoId
      )}&format=json`;
      const resp = await fetch(url, { signal: controller.signal });
      return resp.ok;
    } catch (_) {
      // Network/CORS hiccup should not falsely prune a valid track
      return true;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Preflight and compute/estimate BPM for only the next 1-2 tracks in the queue.
   * Immediately prunes broken tracks (or swaps in an alternate upload).
   */
  async preflightQueueLookahead(queue, lookaheadCount = 2) {
    if (!Array.isArray(queue) || queue.length === 0) return false;
    let mutated = false;
    const limit = Math.min(lookaheadCount, queue.length);

    for (let i = 0; i < limit && i < queue.length; ) {
      const item = queue[i];
      const track = item && item.track;
      if (!track || !track.video_id) {
        queue.splice(i, 1);
        mutated = true;
        continue;
      }

      if (track._preflighted) {
        i += 1;
        continue;
      }

      // 1. If track has a direct CORS audio URL, run full decode + BPM preflight
      if (track.audio_url) {
        try {
          const entry = await this.analyzeAudioUrl(track.video_id, track.audio_url);
          track.bpm = entry.bpm;
          track.bpm_source = entry.source;
          track._preflighted = true;
          i += 1;
          continue;
        } catch (err) {
          // Audio URL failed fetch/CORS/decode -> prune immediately
          queue.splice(i, 1);
          mutated = true;
          if (this.onPrunedTrack) this.onPrunedTrack(track.video_id, err.message);
          continue;
        }
      }

      // 2. YouTube IFrame stream: preflight videoId (and try alternates if broken)
      let ok = await this.checkYouTubePreflight(track.video_id);
      if (!ok) {
        const failedId = track.video_id;
        if (this.onPrunedTrack) this.onPrunedTrack(failedId, "preflight_failed");

        let recovered = false;
        while (Array.isArray(track.alternates) && track.alternates.length > 0) {
          const altId = track.alternates.shift();
          if (await this.checkYouTubePreflight(altId)) {
            track.video_id = altId;
            recovered = true;
            break;
          }
          if (this.onPrunedTrack) this.onPrunedTrack(altId, "preflight_failed");
        }

        if (!recovered) {
          queue.splice(i, 1);
          mutated = true;
          continue;
        }
        mutated = true;
      }

      // Estimate/load BPM (cached or mood-based fallback since YouTube IFrame blocks raw PCM)
      const cached = this.getCachedBpm(track.video_id);
      if (cached) {
        track.bpm = cached.bpm;
        track.bpm_source = cached.source;
      } else {
        const est = this.estimateMoodBpm(track.mood);
        const entry = this.setCachedBpm(track.video_id, est, "mood_estimate");
        track.bpm = entry.bpm;
        track.bpm_source = entry.source;
      }

      track._preflighted = true;
      i += 1;
    }

    return mutated;
  }
}

