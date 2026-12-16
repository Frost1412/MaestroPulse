/**
 * MaestroPulse REST API Client
 */
const MaestroAPI = {
  async getStatus() {
    const res = await fetch("/api/status");
    if (!res.ok) throw new Error(`Status check failed: ${res.status}`);
    return res.json();
  },

  async saveConfig(payload) {
    const res = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`Config save failed: ${res.status}`);
    return res.json();
  },

  async fetchBatch({ mood, language, voice, ttsProvider, elevenlabsVoiceId, djFrequency, currentTrack, excludeTitles }) {
    const res = await fetch("/api/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mood,
        language,
        voice,
        tts_provider: ttsProvider,
        elevenlabs_voice_id: elevenlabsVoiceId,
        dj_frequency: djFrequency,
        current_track: currentTrack || null,
        exclude_titles: excludeTitles || [],
      }),
    });
    if (!res.ok) throw new Error(`Batch fetch failed: ${res.status}`);
    return res.json();
  },

  async sendFeedback({ videoId, action, elapsedSeconds = 0, title = "", artist = "", mood = "auto", language = "vi" }) {
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        video_id: videoId,
        action,
        elapsed_seconds: elapsedSeconds,
        title,
        artist,
        mood,
        language,
      }),
    });
    return res.json();
  },

  async importSeeds(seeds, mood = "auto") {
    const res = await fetch("/api/import-history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seeds, mood }),
    });
    return res.json();
  },

  async importFile(file) {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/import-history", {
      method: "POST",
      body: formData,
    });
    return res.json();
  },

  async reportError(videoId) {
    if (!videoId) return;
    await fetch("/api/report-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ video_id: videoId }),
    }).catch(() => {});
  },
};
