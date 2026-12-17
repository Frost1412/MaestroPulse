/**
 * MaestroPulse YouTube IFrame Conductor & 250ms Transition Loop
 *
 * Invariants that keep transitions safe:
 *  - Every DJ voice-over / fallback timer belongs to a `transitionId`. Starting a new
 *    track, skipping, or hitting an error bumps the id, so stale handlers become no-ops.
 *  - The tick loop and ENDED handler only act on the video that is actually the
 *    current track (guards against stale YouTube state right after loadVideoById).
 *  - The next track is only cued once the DJ has finished speaking (Mode A), or at 70%
 *    of the DJ audio with the music held low until the DJ is done (Mode B).
 */
const DJ_SAFETY_TIMEOUT_MS = 30000;

class MaestroPlayer {
  constructor(callbacks) {
    this.callbacks = callbacks || {};
    this.ytPlayer = null;
    this.ytReady = false;
    this.djAudio = document.getElementById("dj-voice-player");
    this.masterVolume = 100;
    this.transitionMode = "mode_a";

    this.isTransitioning = false;
    this.earlyCueTriggered = false;
    this.djSpeaking = false;
    this.transitionId = 0;
    this.fallbackTimer = null;
    this.tickInterval = null;
    this.volumeRampInterval = null;
    this.loadWatchdog = null;
    this.currentTrack = null;
    this.pendingLoad = null;
  }

  initYouTube() {
    if (window.YT && window.YT.Player) {
      this._createPlayer();
    } else {
      window.onYouTubeIframeAPIReady = () => this._createPlayer();
    }
  }

  _createPlayer() {
    this.ytPlayer = new YT.Player("yt-player", {
      height: "100%",
      width: "100%",
      playerVars: {
        autoplay: 1,
        controls: 1,
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          this.ytReady = true;
          this.ytPlayer.setVolume(this.masterVolume);
          this._startLoop();
          if (this.pendingLoad) {
            const { videoId, volume } = this.pendingLoad;
            this.pendingLoad = null;
            this.ytPlayer.setVolume(volume);
            this.ytPlayer.loadVideoById(videoId);
          }
          if (this.callbacks.onReady) this.callbacks.onReady();
        },
        onStateChange: (event) => this._handleStateChange(event),
        onError: (event) => this._handleError(event),
      },
    });
  }

  unlockAudio() {
    if (!this.djAudio) return;
    // Tiny silent WAV so Chromium truly unlocks HTML5 <audio> on a user gesture
    this.djAudio.src =
      "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
    this.djAudio.muted = true;
    this.djAudio
      .play()
      .then(() => {
        this.djAudio.pause();
        this.djAudio.currentTime = 0;
        this.djAudio.muted = false;
      })
      .catch(() => {
        this.djAudio.muted = false;
      });
  }

  // ---------------------------------------------------------------- DJ voice

  _speak(item, id, { onEarlyCue = null, onDone }) {
    const audio = this.djAudio;
    this.djSpeaking = true;
    if (this.callbacks.onDjSpeakStart) this.callbacks.onDjSpeakStart(item);

    let finished = false;
    const finish = () => {
      if (finished || id !== this.transitionId) return;
      finished = true;
      this._finishSpeaking();
      onDone();
    };

    audio.onended = finish;
    audio.onerror = finish;
    audio.ontimeupdate = onEarlyCue
      ? () => {
          if (
            id === this.transitionId &&
            !this.earlyCueTriggered &&
            audio.duration > 0 &&
            audio.currentTime / audio.duration >= 0.7
          ) {
            this.earlyCueTriggered = true;
            onEarlyCue();
          }
        }
      : null;

    audio.src = item.dj_audio_url;
    audio.currentTime = 0;
    audio.play().catch(finish);

    this._clearFallbackTimer();
    this.fallbackTimer = setTimeout(finish, DJ_SAFETY_TIMEOUT_MS);
  }

  _finishSpeaking() {
    this._clearFallbackTimer();
    if (this.djSpeaking) {
      this.djSpeaking = false;
      if (this.callbacks.onDjSpeakEnd) this.callbacks.onDjSpeakEnd();
    }
  }

  _clearFallbackTimer() {
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }

  // ---------------------------------------------------------------- playback

  playOpeningBroadcast(firstItem) {
    if (!firstItem || !firstItem.track) return;
    if (!firstItem.dj_audio_url || !this.djAudio) {
      this.playTrack(firstItem, this.masterVolume);
      return;
    }

    const introVol = Math.min(20, this.masterVolume);
    this.playTrack(firstItem, introVol);
    const id = ++this.transitionId;
    this.isTransitioning = true;

    this._speak(firstItem, id, {
      onDone: () => {
        this.isTransitioning = false;
        this._rampVolume(introVol, this.masterVolume, 1500, false);
      },
    });
  }

  triggerTransitionNow() {
    if (this.isTransitioning) {
      this.cancelTransition();
    }
    this._beginTransition();
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(100, Number(vol)));
    if (this.ytReady && !this.isTransitioning) {
      this.ytPlayer.setVolume(this.masterVolume);
    }
    if (this.callbacks.onVolumeChange) {
      this.callbacks.onVolumeChange(this.masterVolume, false);
    }
  }

  setTransitionMode(mode) {
    this.transitionMode = mode === "mode_b" ? "mode_b" : "mode_a";
  }

  /**
   * Load and play a track. Unless `keepTransition` is set (Mode B early cue), this
   * also tears down any in-flight DJ voice-over / transition so nothing stale can
   * fire afterwards (skip, error recovery, normal advance).
   */
  playTrack(trackItem, initialVolume = null, keepTransition = false) {
    if (!trackItem || !trackItem.track) return;
    if (keepTransition) {
      this._clearVolumeRamp();
    } else {
      this.cancelTransition();
    }
    this.currentTrack = trackItem.track;

    const targetVol = initialVolume !== null ? initialVolume : this.masterVolume;
    if (this.callbacks.onVolumeChange) this.callbacks.onVolumeChange(targetVol, false);
    if (this.ytReady) {
      this.ytPlayer.setVolume(targetVol);
      this.ytPlayer.loadVideoById(trackItem.track.video_id);
      this._startLoadWatchdog(trackItem.track.video_id);
    } else {
      this.pendingLoad = { videoId: trackItem.track.video_id, volume: targetVol };
    }
    if (this.callbacks.onTrackStarted) {
      this.callbacks.onTrackStarted(trackItem);
    }
  }

  togglePlayPause() {
    if (!this.ytReady) return;
    const state = this.ytPlayer.getPlayerState();
    if (state === YT.PlayerState.PLAYING) {
      this.ytPlayer.pauseVideo();
    } else {
      this.ytPlayer.playVideo();
    }
  }

  getElapsedSeconds() {
    if (!this.ytReady || !this.ytPlayer.getCurrentTime) return 0;
    return this.ytPlayer.getCurrentTime() || 0;
  }

  cancelTransition() {
    this.transitionId += 1;
    this._clearLoadWatchdog();
    this._clearVolumeRamp();
    this._clearFallbackTimer();
    this.isTransitioning = false;
    this.earlyCueTriggered = false;
    if (this.djAudio) {
      this.djAudio.onended = null;
      this.djAudio.onerror = null;
      this.djAudio.ontimeupdate = null;
      this.djAudio.pause();
      try {
        this.djAudio.currentTime = 0;
      } catch (_) {
        /* ignore */
      }
    }
    if (this.djSpeaking) {
      this.djSpeaking = false;
      if (this.callbacks.onDjSpeakEnd) this.callbacks.onDjSpeakEnd();
    }
  }

  // -------------------------------------------------------------- tick loop

  _startLoop() {
    if (this.tickInterval) clearInterval(this.tickInterval);
    this.tickInterval = setInterval(() => this._tick(), 250);
  }

  /** True only when the iframe is really showing the track we think is current. */
  _isCurrentVideoLoaded() {
    if (!this.currentTrack || !this.ytPlayer.getVideoData) return true;
    const data = this.ytPlayer.getVideoData();
    return !data || !data.video_id || data.video_id === this.currentTrack.video_id;
  }

  _tick() {
    if (!this.ytReady || !this.ytPlayer.getPlayerState) return;
    if (this.ytPlayer.getPlayerState() !== YT.PlayerState.PLAYING) return;
    if (!this._isCurrentVideoLoaded()) return;

    const duration = this.ytPlayer.getDuration() || 0;
    const current = this.ytPlayer.getCurrentTime() || 0;
    const remaining = duration - current;

    if (this.callbacks.onProgress) {
      this.callbacks.onProgress(current, duration, remaining, this.isTransitioning);
    }

    if (!this.isTransitioning && duration > 12 && remaining > 0 && remaining <= 7.5) {
      this._beginTransition();
    }
  }

  // ------------------------------------------------------------ transitions

  _beginTransition() {
    const nextItem = this.callbacks.peekNextTrack ? this.callbacks.peekNextTrack() : null;
    if (!nextItem) {
      if (this.callbacks.onQueueEmpty) this.callbacks.onQueueEmpty();
      return;
    }

    const id = ++this.transitionId;
    this.isTransitioning = true;
    this.earlyCueTriggered = false;

    this._rampVolume(this.masterVolume, Math.min(22, this.masterVolume), 1500, true);

    if (nextItem.dj_audio_url && this.djAudio) {
      const modeB = this.transitionMode === "mode_b";
      this._speak(nextItem, id, {
        onEarlyCue: modeB ? () => this._advanceToNext(15, true) : null,
        onDone: () => {
          if (this.earlyCueTriggered) {
            // Next track already playing quietly under the voice: now bring it up.
            this.isTransitioning = false;
            this._rampVolume(15, this.masterVolume, 1500, false);
          } else {
            this._advanceToNext(25, false);
          }
        },
      });
    } else {
      // No DJ commentary for this track (frequency setting): short dim, then advance.
      this._clearFallbackTimer();
      this.fallbackTimer = setTimeout(() => {
        if (id === this.transitionId && this.isTransitioning) {
          this._advanceToNext(25, false);
        }
      }, 1500);
    }
  }

  _advanceToNext(startVol, keepTransition) {
    const nextItem = this.callbacks.consumeNextTrack ? this.callbacks.consumeNextTrack() : null;
    if (!nextItem) {
      this.cancelTransition();
      this._rampVolume(startVol, this.masterVolume, 1200, false);
      if (this.callbacks.onQueueEmpty) this.callbacks.onQueueEmpty();
      return;
    }

    this.playTrack(nextItem, startVol, keepTransition);
    if (!keepTransition) {
      this._rampVolume(startVol, this.masterVolume, 1500, false);
    }
  }

  _rampVolume(fromVol, toVol, durationMs, isDimming) {
    this._clearVolumeRamp();
    const stepMs = 150;
    const steps = Math.max(1, Math.round(durationMs / stepMs));
    let currentStep = 0;

    this.volumeRampInterval = setInterval(() => {
      currentStep += 1;
      const ratio = Math.min(1, currentStep / steps);
      const nextVol = Math.round(fromVol + (toVol - fromVol) * ratio);
      if (this.ytReady) this.ytPlayer.setVolume(nextVol);
      if (this.callbacks.onVolumeChange) this.callbacks.onVolumeChange(nextVol, isDimming);
      if (currentStep >= steps) this._clearVolumeRamp();
    }, stepMs);
  }

  _clearVolumeRamp() {
    if (this.volumeRampInterval) {
      clearInterval(this.volumeRampInterval);
      this.volumeRampInterval = null;
    }
  }

  _startLoadWatchdog(videoId) {
    this._clearLoadWatchdog();
    this.loadWatchdog = setTimeout(() => {
      this.loadWatchdog = null;
      if (!this.ytReady || !this.currentTrack || this.currentTrack.video_id !== videoId) return;
      const st = this.ytPlayer.getPlayerState ? this.ytPlayer.getPlayerState() : -1;
      if (st !== YT.PlayerState.PLAYING && st !== YT.PlayerState.PAUSED) {
        this._handleError({ data: 150 });
      }
    }, 5500);
  }

  _clearLoadWatchdog() {
    if (this.loadWatchdog) {
      clearTimeout(this.loadWatchdog);
      this.loadWatchdog = null;
    }
  }

  // ----------------------------------------------------------- YouTube events

  _handleStateChange(event) {
    if (event.data === YT.PlayerState.PLAYING || event.data === YT.PlayerState.PAUSED) {
      this._clearLoadWatchdog();
    }
    const isPlaying = event.data === YT.PlayerState.PLAYING;
    if (this.callbacks.onPlayStateChange) this.callbacks.onPlayStateChange(isPlaying);

    if (event.data !== YT.PlayerState.ENDED) return;
    // Ignore a stale ENDED from a video we already replaced.
    if (!this._isCurrentVideoLoaded()) return;

    // Transition already running (DJ speaking, or short dim timer): it will advance.
    if (this.isTransitioning) return;

    // Video ended before the 7.5s window triggered (short track / seek to end).
    this._beginTransition();
  }

  _handleError(event) {
    // 2 = bad id, 5 = html5 error, 100 = not found, 101/150 = embed blocked
    this._clearLoadWatchdog();
    const badId = this.currentTrack ? this.currentTrack.video_id : null;
    const keepDjSpeaking = this.djSpeaking;
    if (!keepDjSpeaking) {
      this.cancelTransition();
    }
    if (this.callbacks.onVideoError) {
      this.callbacks.onVideoError(badId, event.data, keepDjSpeaking);
    }
  }
}
