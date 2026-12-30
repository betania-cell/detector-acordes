// Gabarito: cifra "Casinha Branca (60s)" organizada pela usuária (136 BPM, 4/4, tom de E, 37 compassos).
// Áudio sintético; quando houver o áudio real, o ideal é comparar com ele.
import { detectChords } from '../src/index.js';
import { synth } from './synth.js';
const chart = `
| E / / / | A / / / | E / G#7 / | C#m7 / / / |
| B7sus4 / / / | B7 / / / | E / / / | F#m7 / / / |
| G#m7 / / / | A / / / | E / / / | A / / / |
| B7sus4 / / / | B7 / / / | E / / / | F#m7 / / / |
| G#m7 / / / | A / / / | E / / / | A / / / |
| B7sus4 / / / | B7 / / / | A / / / | B/A / / / |
| G#m7 / / / | C#m7 / / / | F#m7 / / / | B7 / / / |
| E / / / | Bm7 / E7 / | A / / / | B/A / / / |
| G#m7 / / / | C#m7 / / / | C7M / / / | B7 / / / |
| E / / / |`;
const bars = chart.split('|').map((s) => s.trim()).filter(Boolean).map((b) => b.split(/\s+/).filter((x) => x !== '/' ));
// cada compasso: [acordes por compasso]; 2 acordes => 2 tempos cada
const prog = [], truth = [];
bars.forEach((b, bi) => {
  const per = 4 / b.length;
  b.forEach((c, i) => { prog.push(c); truth.push({ chord: c, bar: bi + 1, beat: 1 + i * per }); });
});
// sintetiza em passos de 2 tempos
const steps = [];
bars.forEach((b) => { const per = 4 / b.length; b.forEach((c) => { for (let k = 0; k < per / 2; k++) steps.push(c); }); });
const bpm = 136, beat = 60 / bpm;
const { samples, sampleRate } = synth(steps, { band: true, bpm, chordSeconds: beat * 2, seed: 7, noise: 0.02 });
const t0 = performance.now();
const r = detectChords(samples, sampleRate);
console.log('bars', bars.length, 'compassos esperados | tempo:', r.tempo.bpm, 'BPM, confiança', r.tempo.confidence, '| tom', r.key.name, `| ${(performance.now() - t0).toFixed(0)} ms`);
const fam = (n) => n.replace(/\/.*$/, '').replace(/7M|7sus4|sus4|7|°/g, (m) => ({ '7M': '7M', '7sus4': 'S', sus4: 'S', 7: '7', '°': '°' }[m]));
let exactPos = 0, exactName = 0, rootOk = 0;
const wrong = [];
for (const t of truth) {
  const got = r.chords.find((c) => c.bar === t.bar && c.beat === t.beat);
  if (got) exactPos++;
  const root = (n) => n.match(/^[A-G](#|b)?/)[0];
  if (got && root(got.chord) === root(t.chord)) rootOk++;
  if (got && got.chord === t.chord) exactName++;
  else wrong.push(`${t.bar}.${t.beat} esperado ${t.chord}  detectado ${got ? got.chord : '(nenhum)'}`);
}
console.log(`posições com acorde: ${exactPos}/${truth.length} | mesma fundamental: ${rootOk}/${truth.length} | nome exato: ${exactName}/${truth.length}`);
console.log(wrong.join('\n'));
const ok = Math.abs(r.tempo.bpm - bpm) <= 2 && r.key.name === 'E' && exactPos === truth.length && rootOk === truth.length && exactName >= truth.length - 4;
console.log(ok ? 'OK   Casinha Branca (cifra do usuário como gabarito)' : 'FALHA Casinha Branca');
process.exit(ok ? 0 : 1);
