/** Converte o resultado em texto de cifra (compatível com o editor do Harmona). */

export function formatTime(seconds) {
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * @param {{chords: {start:number, chord:string}[], key: {name:string}|null}} result
 * @param {{perLine?: number, timestamps?: boolean, title?: string}} [options]
 */
export function toChordSheet(result, { perLine = 4, timestamps = true, title } = {}) {
  const lines = [];
  if (title) lines.push(title, '');
  if (result.key) lines.push(`Tom: ${result.key.name}`, '');
  const chords = result.chords.filter((c) => c.chord !== 'N');
  for (let i = 0; i < chords.length; i += perLine) {
    const group = chords.slice(i, i + perLine);
    const body = group.map((c) => c.chord.padEnd(8)).join('').trimEnd();
    lines.push(timestamps ? `[${formatTime(group[0].start)}]  ${body}` : body);
  }
  return lines.join('\n');
}

/**
 * Cifra por compasso, usando o BPM e a grade detectados.
 *   Tom: G · 96 BPM · 4/4
 *   [0:00]  | G | D/F# | Em | C D |
 * Se a música não pôde ser encaixada em compassos, cai na cifra simples.
 * @param {{chords: object[], key: {name:string}|null, tempo: {bpm:number, beatsPerBar:number, quantized:boolean}|null}} result
 * @param {{barsPerLine?: number, timestamps?: boolean, title?: string}} [options]
 */
export function toBarSheet(result, { barsPerLine = 4, timestamps = true, title } = {}) {
  const t = result.tempo;
  if (!t || !t.quantized || result.chords.every((c) => c.bar == null)) return toChordSheet(result, { timestamps, title });

  const gridded = result.chords.filter((c) => c.bar != null && c.bar >= 1);
  if (!gridded.length) return toChordSheet(result, { timestamps, title });
  const lastBar = Math.max(...gridded.map((c) => c.bar + Math.max(0, Math.ceil((c.beat - 1 + c.beats) / t.beatsPerBar) - 1)));
  const bars = Array.from({ length: lastBar }, () => []);
  const label = (c) => (c.chord === 'N' ? '–' : c.chord);
  let carried = null;
  for (let b = 1; b <= lastBar; b++) {
    const starting = gridded.filter((c) => c.bar === b);
    const cell = [];
    if (!starting.length || starting[0].beat > 1) {
      if (carried) cell.push(label(carried));
    }
    starting.forEach((c) => cell.push(label(c)));
    if (starting.length) carried = starting[starting.length - 1];
    bars[b - 1] = { cell, time: starting[0]?.gridStart };
  }

  const lines = [];
  if (title) lines.push(title, '');
  const head = [];
  if (result.key) head.push(`Tom: ${result.key.name}`);
  head.push(`${Math.round(t.bpm)} BPM`, `${t.beatsPerBar}/4`);
  lines.push(head.join(' · '), '');
  for (let i = 0; i < bars.length; i += barsPerLine) {
    const group = bars.slice(i, i + barsPerLine);
    const body = '| ' + group.map((g) => (g.cell.join(' ') || '%')).join(' | ') + ' |';
    const when = group.find((g) => g.time != null)?.time;
    lines.push(timestamps && when != null ? `[${formatTime(when)}]  ${body}` : body);
  }
  return lines.join('\n');
}
