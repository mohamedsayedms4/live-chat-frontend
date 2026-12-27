export const WAVEFORM_BARS = 28;

const MIN_BAR_HEIGHT = 0.12;
const HASH_MULTIPLIER = 31;
const HASH_RANGE = 1000;

/** The loudness of each slice of a recording, from 0 to 1, for drawing its waveform. */
export async function measureWaveform(blob: Blob, bars = WAVEFORM_BARS): Promise<number[]> {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    const samples = audio.getChannelData(0);
    const sliceLength = Math.max(1, Math.floor(samples.length / bars));
    const peaks: number[] = [];

    for (let bar = 0; bar < bars; bar++) {
      let sum = 0;
      const start = bar * sliceLength;
      for (let index = start; index < start + sliceLength && index < samples.length; index++) {
        sum += samples[index] * samples[index];
      }
      peaks.push(Math.sqrt(sum / sliceLength));
    }

    return normalise(peaks);
  } finally {
    void context.close();
  }
}

/** A stable stand-in shape, used until the audio is decoded or when it can't be. */
export function placeholderWaveform(seed: string, bars = WAVEFORM_BARS): number[] {
  let hash = 0;
  const peaks: number[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const character = seed.charCodeAt(bar % Math.max(seed.length, 1)) || bar;
    hash = (hash * HASH_MULTIPLIER + character) % HASH_RANGE;
    peaks.push(hash / HASH_RANGE);
  }
  return normalise(peaks);
}

function normalise(peaks: readonly number[]): number[] {
  const loudest = Math.max(...peaks, Number.EPSILON);
  return peaks.map((peak) => Math.max(MIN_BAR_HEIGHT, peak / loudest));
}
