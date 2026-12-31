export type Quality = 'maj' | 'min' | '7' | 'maj7' | 'm7' | 'dim' | 'sus4' | '7sus4' | 'N';

export interface DetectedChord {
  /** início, em segundos */
  start: number;
  /** fim, em segundos */
  end: number;
  /** nome pronto para mostrar, ex.: "D/F#", "C7M", "N" (sem acorde) */
  chord: string;
  /** classe de altura da fundamental (0 = C … 11 = B), -1 para "N" */
  root: number;
  quality: Quality;
  /** classe de altura do baixo quando é inversão, senão null */
  bass: number | null;
  /** 0..1 */
  confidence: number;
  /** compasso (1, 2, 3…; 0 = antes do primeiro compasso). Só quando tempo.quantized */
  bar?: number;
  /** tempo dentro do compasso (1..beatsPerBar). Só quando tempo.quantized */
  beat?: number;
  /** duração em tempos (batidas) */
  beats?: number;
  /** início encaixado na grade de batidas, em segundos */
  gridStart?: number;
}

export interface TempoInfo {
  bpm: number;
  /** 0..1 */
  confidence: number;
  beatsPerBar: number;
  /** qual batida (0..beatsPerBar-1) da grade abre o compasso */
  downbeat: number;
  /** instante da primeira batida da grade, em segundos */
  firstBeat: number;
  /** true quando os acordes foram encaixados em compassos (andamento confiável) */
  quantized: boolean;
}

export interface DetectionResult {
  chords: DetectedChord[];
  key: { tonic: number; mode: 'major' | 'minor'; name: string } | null;
  /** andamento e compasso; null se não deu para estimar */
  tempo: TempoInfo | null;
  /** desvio de afinação da gravação, em cents */
  tuning: number;
  /** duração, em segundos */
  duration: number;
}

export interface DetectOptions {
  /** 'completo' (padrão) inclui 7, 7M, m7, °, sus4; 'basico' só maiores e menores */
  vocabulary?: 'basico' | 'completo';
  /** 'br' (padrão): C7M, C°   'intl': Cmaj7, Cdim */
  notation?: 'br' | 'intl';
  /** indica inversões como D/F# (padrão true) */
  detectBass?: boolean;
  /** duração mínima de um acorde, em segundos (padrão 0.5) */
  minDuration?: number;
  /** 0.5..0.999; maior = menos trocas de acorde (padrão 0.95) */
  stickiness?: number;
  /** janela do filtro de mediana em segundos (padrão 1.0); maior ignora mais a melodia */
  smoothing?: number;
  /** estima o BPM e encaixa os acordes em compassos (padrão true) */
  tempo?: boolean;
  /** tempos por compasso (padrão 4) */
  beatsPerBar?: number;
  /** BPM já conhecido; pula a estimativa */
  bpm?: number;
  /** instante (s) de uma batida conhecida, usado junto com bpm (padrão 0) */
  firstBeat?: number;
  /** bônus (ex.: 0.03) aos acordes do tom; desligado por padrão */
  keyPrior?: number;
  /** instante (s) em que um compasso começa; fixa a grade e o tempo 1 (usar com bpm) */
  barStart?: number;
  /** sétima dominante só se resolve (uma quarta acima) ou é o V do tom; senão vira tríade maior (padrão true) */
  dominantRule?: boolean;
  onProgress?: (fraction: number) => void;
}

export function detectChords(
  samples: Float32Array | ArrayLike<number>,
  sampleRate: number,
  options?: DetectOptions,
): DetectionResult;

export function audioBufferToMono(buffer: {
  length: number;
  numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}): Float32Array;

export function toChordSheet(
  result: Pick<DetectionResult, 'chords' | 'key'>,
  options?: { perLine?: number; timestamps?: boolean; title?: string },
): string;

export function toBarSheet(
  result: Pick<DetectionResult, 'chords' | 'key' | 'tempo'>,
  options?: { barsPerLine?: number; timestamps?: boolean; title?: string },
): string;

export function estimateTempo(
  samples: Float32Array | ArrayLike<number>,
  sampleRate: number,
  options?: { minBpm?: number; maxBpm?: number },
): { bpm: number; confidence: number; period: number; phase: number } | null;

export function formatTime(seconds: number): string;
export function chordName(
  root: number,
  quality: Quality,
  bass?: number | null,
  options?: { flats?: boolean; notation?: 'br' | 'intl' },
): string;
export function noteName(pc: number, flats?: boolean): string;
