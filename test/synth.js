/** Gera áudio sintético de progressões de acordes para testar o detector. */

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const IV = { '7sus4': [0, 5, 7, 10], '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], '7M': [0, 4, 7, 11], m7: [0, 3, 7, 10], '°': [0, 3, 6], sus4: [0, 5, 7] };

export function parseChord(name) {
  const [main, bassName] = name.split('/');
  const m = main.match(/^([A-G](?:#|b)?)(.*)$/);
  const root = NOTE[m[1]];
  const iv = IV[m[2]];
  if (iv == null) throw new Error('acorde desconhecido no teste: ' + name);
  return { root, intervals: iv, bass: bassName ? NOTE[bassName] : root };
}

// gerador pseudoaleatório determinístico
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/**
 * @param {string[]} progression nomes dos acordes
 * @param {object} o
 */
export function synth(progression, {
  sampleRate = 44100,
  chordSeconds = 2,
  tuningCents = 0,
  noise = 0.01,
  leadSilence = 0,
  seed = 1,
  timbre = 'piano',
  band = false,
  bassBoost = false,
  bpm = 120,
} = {}) {
  const rand = rng(seed);
  const total = Math.ceil((leadSilence + progression.length * chordSeconds) * sampleRate);
  const out = new Float32Array(total);
  const freq = (midi) => 440 * 2 ** ((midi - 69 + tuningCents / 100) / 12);

  progression.forEach((name, idx) => {
    const { root, intervals, bass } = parseChord(name);
    // voicing: baixo na oitava 2, acorde na oitava 3-4 em posição variada
    const notes = [36 + bass];
    const base = 48 + root + (rand() < 0.5 ? 0 : 12) - (root > 6 ? 12 : 0);
    intervals.forEach((iv) => notes.push(base + iv));
    if (rand() < 0.6) notes.push(base + 12); // dobra a fundamental
    const start = Math.floor((leadSilence + idx * chordSeconds) * sampleRate);
    const len = Math.floor(chordSeconds * sampleRate);
    notes.forEach((midi, ni) => {
      const f0 = freq(midi) * 2 ** (((rand() - 0.5) * 12) / 1200); // ±6 cents
      const amp = ni === 0 ? (bassBoost ? 0.5 : 0.35) : 0.22;
      const harmonics = timbre === 'organ' ? 4 : 8;
      for (let h = 1; h <= harmonics; h++) {
        const fh = f0 * h * (1 + 0.0004 * h * h); // leve inarmonicidade
        if (fh > sampleRate / 2 - 500) break;
        const ah = amp / h ** (timbre === 'organ' ? 0.5 : 1.1);
        const phase = rand() * 2 * Math.PI;
        const w = (2 * Math.PI * fh) / sampleRate;
        const restrike = band ? 1.0 : Infinity; // com banda, o acompanhamento é retocado a cada 1 s
        for (let i = 0; i < len; i++) {
          const t = (i / sampleRate) % restrike;
          const env = timbre === 'organ'
            ? Math.min(1, t * 50) * Math.min(1, (len - i) / (0.02 * sampleRate))
            : Math.min(1, t * 200) * Math.exp(-t * (0.8 + 0.3 * h)) * Math.min(1, (len - i) / (0.02 * sampleRate));
          out[start + i] += ah * env * Math.sin(w * i + phase);
        }
      }
    });
  });
  if (band) addBand(out, sampleRate, rand, progression, chordSeconds, leadSilence, freq, 60 / bpm);
  for (let i = 0; i < total; i++) out[i] += noise * (rand() * 2 - 1);
  return { samples: out, sampleRate };
}

/** Bateria (bumbo + chimbal) e uma melodia com notas de passagem, por cima dos acordes. */
function addBand(out, sr, rand, progression, chordSeconds, lead, freq, beat) {
  const startAt = lead;
  for (let t = startAt; t < out.length / sr - 0.2; t += beat) {
    const s = Math.floor(t * sr);
    // bumbo: senoide descendo de 120 a 45 Hz
    let ph = 0;
    for (let i = 0; i < 0.25 * sr && s + i < out.length; i++) {
      const f = 45 + 75 * Math.exp(-i / (0.03 * sr));
      ph += (2 * Math.PI * f) / sr;
      out[s + i] += 0.5 * Math.sin(ph) * Math.exp(-i / (0.08 * sr));
    }
    // chimbal no contratempo: ruído curto
    const h = Math.floor((t + beat / 2) * sr);
    for (let i = 0; i < 0.05 * sr && h + i < out.length; i++) {
      out[h + i] += 0.15 * (rand() * 2 - 1) * Math.exp(-i / (0.01 * sr));
    }
  }
  // melodia: 4 notas por acorde, 2 do acorde e 2 de passagem (escala maior)
  const SCALE = [0, 2, 4, 5, 7, 9, 11];
  progression.forEach((name, idx) => {
    const { root, intervals } = parseChord(name);
    const tones = [root + intervals[1], root + 2, root + intervals[2], root + 5];
    tones.forEach((pc, j) => {
      const midi = 72 + (((pc % 12) + 12) % 12);
      const step = SCALE.includes((pc - root + 12) % 12) || j % 2 === 0 ? midi : midi;
      const f0 = freq(step);
      const s = Math.floor((lead + idx * chordSeconds + (j * chordSeconds) / 4) * sr);
      const len = Math.floor((chordSeconds / 4) * sr);
      for (let hh = 1; hh <= 5; hh++) {
        const w = (2 * Math.PI * f0 * hh) / sr;
        for (let i = 0; i < len && s + i < out.length; i++) {
          const env = Math.min(1, i / (0.02 * sr)) * Math.min(1, (len - i) / (0.02 * sr));
          out[s + i] += (0.18 / hh) * env * Math.sin(w * i * (1 + 0.003 * Math.sin((i / sr) * 30)));
        }
      }
    });
  });
}
