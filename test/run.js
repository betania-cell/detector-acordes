import { detectChords, toChordSheet } from '../src/index.js';
import { synth, parseChord } from './synth.js';

const CASES = [
  { name: 'Pop em G com inversão', prog: ['G', 'D/F#', 'Em', 'C', 'G', 'D', 'C', 'D'], key: 'G' },
  { name: 'Menor: Am F C G', prog: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'], key: 'C' },
  { name: 'Tétrades: 7M m7 7', prog: ['C7M', 'Am7', 'Dm7', 'G7', 'C7M', 'Am7', 'Dm7', 'G7'], key: 'C' },
  { name: 'Tom com bemóis', prog: ['Bb', 'Eb', 'F', 'Gm', 'Bb', 'Eb', 'F', 'Bb'], key: 'Bb' },
  { name: 'Afinação +35 cents', prog: ['E', 'A', 'B', 'C#m', 'E', 'A', 'B', 'E'], key: 'E', opts: { tuningCents: 35 } },
  { name: 'Silêncio inicial + ruído', prog: ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'G', 'A'], key: 'D', opts: { leadSilence: 1.5, noise: 0.04 } },
  { name: 'Timbre de órgão, trocas rápidas (1 s)', prog: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'], key: 'F', opts: { timbre: 'organ', chordSeconds: 1 } },
  { name: 'Banda: bateria + melodia com notas de passagem', prog: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D', 'G'], key: 'G', opts: { band: true } },
  { name: 'Banda em tom menor com tétrades', prog: ['Am7', 'Dm7', 'G7', 'C7M', 'F7M', 'Dm7', 'E7', 'Am'], key: 'Am', opts: { band: true, noise: 0.03 } },
  { name: 'Baixo forte em F# (D/F# não pode virar D7M)', prog: ['G', 'D/F#', 'Em', 'C', 'G', 'D/F#', 'Em', 'C'], key: 'G', opts: { sampleRate: 22050, bassBoost: true } },
  { name: 'Sus4 e diminuto', prog: ['Dsus4', 'D', 'G', 'G#°', 'Am', 'D7', 'G', 'G'], key: 'G' },
];

// "C#m7/E" -> chave comparável por classe de altura
// mode: 'exato' | 'baixo' (exato + inversão) | 'triade' (só fundamental + maior/menor)
function canon(name, mode) {
  if (name === 'N') return 'N';
  const p = parseChord(name.replace('maj7', '7M').replace('dim', '°'));
  let q = name.split('/')[0].replace(/^[A-G](#|b)?/, '');
  if (mode === 'triade') q = q.startsWith('m') ? 'm' : q === '°' ? '°' : '';
  return `${p.root}:${q}` + (mode === 'baixo' && p.bass !== p.root ? `/${p.bass}` : '');
}

function accuracy(chords, truth, lead, secs, total, mode) {
  let ok = 0, count = 0;
  for (let t = 0.05; t < total; t += 0.05) {
    const expected = t < lead ? 'N' : truth[Math.min(truth.length - 1, Math.floor((t - lead) / secs))];
    // ignora 0,25 s ao redor de cada troca (janela de análise)
    const nearChange = ((t - lead) % secs + secs) % secs < 0.25 || ((t - lead) % secs) > secs - 0.25;
    if (nearChange) continue;
    const got = chords.find((c) => t >= c.start && t < c.end)?.chord ?? 'N';
    count++;
    if (canon(got, mode) === canon(expected, mode)) ok++;
  }
  return ok / count;
}

let failures = 0;
for (const c of CASES) {
  const opts = { chordSeconds: 2, leadSilence: 0, ...(c.opts || {}) };
  const { samples, sampleRate } = synth(c.prog, { ...opts, seed: c.name.length });
  const t0 = performance.now();
  const r = detectChords(samples, sampleRate);
  const ms = performance.now() - t0;
  const args = [r.chords, c.prog, opts.leadSilence, opts.chordSeconds, r.duration];
  const accTriad = accuracy(...args, 'triade');
  const acc = accuracy(...args, 'exato');
  const accBass = accuracy(...args, 'baixo');
  const keyOk = r.key?.name === c.key;
  const pass = accTriad >= 0.9 && acc >= 0.7 && keyOk;
  if (!pass) failures++;
  console.log(`${pass ? 'OK  ' : 'FALHA'} ${c.name}`);
  console.log(`      tríade ${(accTriad * 100).toFixed(0)}% | exato ${(acc * 100).toFixed(0)}% | com inversão ${(accBass * 100).toFixed(0)}% | tom ${r.key?.name} (esperado ${c.key}) | afinação ${r.tuning} cents | ${ms.toFixed(0)} ms`);
  console.log(`      esperado: ${c.prog.join(' ')}`);
  console.log(`      detectado: ${r.chords.map((x) => x.chord).join(' ')}`);
}

// ---- andamento e compassos ----
const TEMPO_CASES = [
  { name: '90 BPM, 1 acorde por compasso', bpm: 90, beatsEach: 4, prog: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'] },
  { name: '120 BPM, 1 acorde por compasso', bpm: 120, beatsEach: 4, prog: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D'] },
  { name: '140 BPM, silêncio de 1,3 s no começo', bpm: 140, beatsEach: 4, lead: 1.3, prog: ['D', 'A', 'Bm', 'G', 'D', 'A', 'Bm', 'G'] },
  { name: '100 BPM, 2 acordes por compasso', bpm: 100, beatsEach: 2, prog: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C', 'Am', 'G', 'Em', 'F', 'C', 'G', 'F', 'C'] },
];
for (const c of TEMPO_CASES) {
  const beat = 60 / c.bpm;
  const lead = c.lead ?? 0;
  const { samples, sampleRate } = synth(c.prog, { band: true, bpm: c.bpm, chordSeconds: beat * c.beatsEach, leadSilence: lead, seed: 5 });
  const r = detectChords(samples, sampleRate);
  const real = r.chords.filter((x) => x.chord !== 'N');
  const bpmOk = r.tempo && Math.abs(r.tempo.bpm - c.bpm) / c.bpm < 0.02;
  // cada acorde esperado deve cair no compasso/tempo certo: compasso = i*beatsEach/4, tempo = 1 ou 3
  // cada acorde esperado precisa cair no compasso/tempo certo, com a mesma fundamental e maior/menor
  const family = (name) => canon(name, 'triade');
  const gridOk = c.prog.every((expected, i) => {
    const absBeat = i * c.beatsEach;
    const bar = Math.floor(absBeat / 4) + 1;
    const beat = (absBeat % 4) + 1;
    const got = real.find((x) => x.bar === bar && x.beat === beat);
    return got && family(got.chord) === family(expected);
  });
  const pass = bpmOk && gridOk;
  if (!pass) failures++;
  console.log(`${pass ? 'OK  ' : 'FALHA'} ${c.name}`);
  console.log(`      BPM ${r.tempo?.bpm} (esperado ${c.bpm}) | confiança ${r.tempo?.confidence} | compasso ${gridOk ? 'certo' : 'ERRADO'}`);
  console.log(`      detectado: ${real.map((x) => `${x.chord}@${x.bar}.${x.beat}`).join(' ')}`);
}

const demo = synth(['G', 'D/F#', 'Em', 'C'], { seed: 3 });
console.log('\nExemplo de cifra gerada:\n' + toChordSheet(detectChords(demo.samples, demo.sampleRate)));

const TOTAL = CASES.length + TEMPO_CASES.length;
console.log(`\n${TOTAL - failures}/${TOTAL} casos aprovados`);
process.exit(failures ? 1 : 0);
