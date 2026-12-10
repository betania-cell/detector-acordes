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
