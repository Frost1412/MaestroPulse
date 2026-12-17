/**
 * MaestroPulse Web Worker — Non-blocking BPM Detection
 * Receives a mono Float32Array (30-45s middle slice) and estimates BPM via
 * onset energy peaks and inter-onset interval histogram.
 */
self.onmessage = function (event) {
  const { id, channelData, sampleRate } = event.data || {};
  if (!channelData || !sampleRate || channelData.length === 0) {
    self.postMessage({ id, bpm: null, error: "empty_audio" });
    return;
  }

  try {
    const bpm = detectBpmFromPcm(channelData, sampleRate);
    self.postMessage({ id, bpm, error: null });
  } catch (err) {
    self.postMessage({ id, bpm: null, error: String(err && err.message ? err.message : err) });
  }
};

function detectBpmFromPcm(samples, sampleRate) {
  // Compute RMS energy in ~23ms windows (hop = 512 samples at ~44.1kHz)
  const windowSize = Math.max(256, Math.floor(sampleRate * 0.023));
  const hopSize = Math.max(128, Math.floor(windowSize / 2));
  const energies = [];

  for (let i = 0; i + windowSize <= samples.length; i += hopSize) {
    let sum = 0;
    for (let j = 0; j < windowSize; j += 1) {
      const s = samples[i + j];
      sum += s * s;
    }
    energies.push(Math.sqrt(sum / windowSize));
  }

  if (energies.length < 16) return null;

  // Dynamic local-average peak picking
  const localRadius = 12;
  const minPeakGapFrames = Math.max(1, Math.floor((0.28 * sampleRate) / hopSize)); // <= ~214 BPM
  const peaks = [];
  let lastPeak = -minPeakGapFrames;

  for (let i = localRadius; i < energies.length - localRadius; i += 1) {
    let localAvg = 0;
    for (let k = i - localRadius; k <= i + localRadius; k += 1) {
      localAvg += energies[k];
    }
    localAvg /= localRadius * 2 + 1;

    if (
      energies[i] > localAvg * 1.32 &&
      energies[i] >= energies[i - 1] &&
      energies[i] >= energies[i + 1] &&
      i - lastPeak >= minPeakGapFrames
    ) {
      peaks.push(i);
      lastPeak = i;
    }
  }

  if (peaks.length < 4) return null;

  // Build interval histogram across 60..180 BPM
  const histogram = new Map();
  for (let i = 0; i < peaks.length; i += 1) {
    for (let j = i + 1; j < Math.min(peaks.length, i + 8); j += 1) {
      const deltaSeconds = ((peaks[j] - peaks[i]) * hopSize) / sampleRate;
      if (deltaSeconds <= 0) continue;
      let bpm = 60 / deltaSeconds;
      while (bpm < 70) bpm *= 2;
      while (bpm > 175) bpm /= 2;
      const rounded = Math.round(bpm);
      histogram.set(rounded, (histogram.get(rounded) || 0) + 1);
    }
  }

  if (histogram.size === 0) return null;

  let bestBpm = null;
  let bestCount = -1;
  for (const [bpm, count] of histogram.entries()) {
    // Smoothly include +/- 1 BPM neighbors
    const score =
      count +
      (histogram.get(bpm - 1) || 0) * 0.5 +
      (histogram.get(bpm + 1) || 0) * 0.5;
    if (score > bestCount) {
      bestCount = score;
      bestBpm = bpm;
    }
  }

  return bestBpm;
}

