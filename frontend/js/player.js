/**
 * MaestroPulse YouTube IFrame Conductor & 250ms Transition Loop
 */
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
    this.tickInterval = null;
    this.volumeRampInterval = null;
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
    if (this.djAudio) {
      // Load a tiny silent WAV so Chromium truly unlocks HTML5 <audio> on user gesture
      this.djAudio.src =
        "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
      this.djAudio.muted = true;
      this.djAudio.play().then(() => {
        this.djAudio.pause();
        this.djAudio.currentTime = 0;
        this.djAudio.muted = false;
      }).catch(() => {
        this.djAudio.muted = false;
      });
    }
  }

  playOpeningBroadcast(firstItem) {
    if (!firstItem || !firstItem.track) return;
    if (!firstItem.dj_audio_url || !this.djAudio) {
      this.playTrack(firstItem, this.masterVolume);
      return;
    }

    const introVol = Math.min(20, this.masterVolume);
    this.playTrack(firstItem, introVol);
    this.isTransitioning = true;

    if (this.callbacks.onDjSpeakStart) {
      this.callbacks.onDjSpeakStart(firstItem);
    }

    this.djAudio.src = firstItem.dj_audio_url;
    this.djAudio.currentTime = 0;
    this.djAudio.ontimeupdate = null;
    this.djAudio.onended = () => {
      if (this.callbacks.onDjSpeakEnd) {
        this.callbacks.onDjSpeakEnd();
      }
      this.isTransitioning = false;
      this._rampVolume(introVol, this.masterVolume, 1500, false);
    };
    this.djAudio.play().catch((err) => {
      console.warn("Opening DJ audio play failed:", err);
      if (this.callbacks.onDjSpeakEnd) this.callbacks.onDjSpeakEnd();
      this.isTransitioning = false;
      this._rampVolume(introVol, this.masterVolume, 800, false);
    });
  }

  triggerTransitionNow() {
    if (!this.isTransitioning) {
      this._beginTransition();
    }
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

  playTrack(trackItem, initialVolume = null) {
    if (!trackItem || !trackItem.track) return;
    this._clearVolumeRamp();
    this.isTransitioning = false;
    this.earlyCueTriggered = false;
    this.currentTrack = trackItem.track;

    const targetVol = initialVolume !== null ? initialVolume : this.masterVolume;
    if (this.ytReady) {
      this.ytPlayer.setVolume(targetVol);
      this.ytPlayer.loadVideoById(trackItem.track.video_id);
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
    this._clearVolumeRamp();
    this.isTransitioning = false;
    this.earlyCueTriggered = false;
    if (this.djAudio) {
      this.djAudio.pause();
      this.djAudio.currentTime = 0;
      this.djAudio.onended = null;
      this.djAudio.ontimeupdate = null;
    }
  }

  _startLoop() {
    if (this.tickInterval) clearInterval(this.tickInterval);
    this.tickInterval = setInterval(() => this._tick(), 250);
  }

  _tick() {
    if (!this.ytReady || !this.ytPlayer.getPlayerState) return;
    const state = this.ytPlayer.getPlayerState();
    if (state !== YT.PlayerState.PLAYING) return;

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

  _beginTransition() {
    const nextItem = this.callbacks.peekNextTrack ? this.callbacks.peekNextTrack() : null;
    if (!nextItem) return;

    this.isTransitioning = true;
    this.earlyCueTriggered = false;

    const dimTarget = Math.min(22, this.masterVolume);
    this._rampVolume(this.masterVolume, dimTarget, 1500, true);

    if (nextItem.dj_audio_url && this.djAudio) {
      if (this.callbacks.onDjSpeakStart) {
        this.callbacks.onDjSpeakStart(nextItem);
      }

      this.djAudio.src = nextItem.dj_audio_url;
      this.djAudio.currentTime = 0;

      this.djAudio.ontimeupdate = () => {
        if (
          this.transitionMode === "mode_b" &&
          !this.earlyCueTriggered &&
          this.djAudio.duration > 0 &&
          this.djAudio.currentTime / this.djAudio.duration >= 0.7
        ) {
          this.earlyCueTriggered = true;
          this._advanceToNext(15);
        }
      };

      this.djAudio.onended = () => {
        if (this.callbacks.onDjSpeakEnd) {
          this.callbacks.onDjSpeakEnd();
        }
        if (this.transitionMode === "mode_a" || !this.earlyCueTriggered) {
          this._advanceToNext(25);
        } else {
          this._rampVolume(15, this.masterVolume, 1500, false);
          this.isTransitioning = false;
        }
      };

      this.djAudio.play().catch(() => {
        if (this.callbacks.onDjSpeakEnd) this.callbacks.onDjSpeakEnd();
        this._advanceToNext(25);
      });
    } else {
      // No DJ commentary for this track based on frequency setting
      setTimeout(() => {
        if (this.isTransitioning) {
          this._advanceToNext(25);
        }
      }, 1500);
    }
  }

  _advanceToNext(startVol) {
    const nextItem = this.callbacks.consumeNextTrack ? this.callbacks.consumeNextTrack() : null;
    if (!nextItem) {
      this.isTransitioning = false;
      this._rampVolume(startVol, this.masterVolume, 1200, false);
      return;
    }

    this.playTrack(nextItem, startVol);
    this._rampVolume(startVol, this.masterVolume, 1500, false);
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
      if (this.ytReady) {
        this.ytPlayer.setVolume(nextVol);
      }
      if (this.callbacks.onVolumeChange) {
        this.callbacks.onVolumeChange(nextVol, isDimming);
      }
      if (currentStep >= steps) {
        this._clearVolumeRamp();
      }
    }, stepMs);
  }

  _clearVolumeRamp() {
    if (this.volumeRampInterval) {
      clearInterval(this.volumeRampInterval);
      this.volumeRampInterval = null;
    }
  }

  _handleStateChange(event) {
    const isPlaying = event.data === YT.PlayerState.PLAYING;
    if (this.callbacks.onPlayStateChange) {
      this.callbacks.onPlayStateChange(isPlaying);
    }

    // Edge case: video ended early before 7.5s transition completed
    if (event.data === YT.PlayerState.ENDED) {
      this._clearVolumeRamp();
      if (this.djAudio && !this.djAudio.paused && !this.djAudio.ended) {
        // Let DJ finish speaking, then advance
        return;
      }
      if (!this.isTransitioning) {
        this._beginTransition();
        return;
      }
      this.isTransitioning = false;
      this._advanceToNext(25);
    }
  }

  _handleError(event) {
    // 100 = not found, 101/150 = embed blocked
    const badId = this.currentTrack ? this.currentTrack.video_id : null;
    this.cancelTransition();
    if (this.callbacks.onVideoError) {
      this.callbacks.onVideoError(badId, event.data);
    }
  }
}
