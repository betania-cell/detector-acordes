# Detector de Acordes

Ouve uma música e devolve os acordes **mais próximos do original**, no tempo certo, com o tom da música.

- Roda no navegador e no Node, **sem nenhuma dependência**.
- O áudio não sai do aparelho: a análise é toda local.
- É um módulo independente, pensado para ser usado no **Harmona**, no **Homero** e em ideias futuras.

## Experimentar

Abra `index.html` por um servidor local (os módulos ES não carregam via `file://`):

```bash
npx serve .
# ou: python3 -m http.server
```

Envie um MP3/WAV e veja o acorde atual, a linha do tempo clicável e a cifra pronta para colar no Harmona.

Se ativar o **GitHub Pages** neste repositório (Settings → Pages → branch `main`), a página fica online.

## Usar no código

```js
import { detectChords, audioBufferToMono, toChordSheet } from './src/index.js';

// No navegador, a partir de um arquivo:
const ctx = new AudioContext();
const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
const result = detectChords(audioBufferToMono(buffer), buffer.sampleRate);

result.key;      // { name: 'G', mode: 'major', tonic: 7 }
result.tempo;    // { bpm: 120, beatsPerBar: 4, quantized: true, ... }
result.chords;   // [{ start: 0, end: 1.9, chord: 'G', confidence: 0.93, ... }, ...]
toChordSheet(result);
// Tom: G
//
// [0:00]  G       D/F#    Em      C

toBarSheet(result);   // cifra por compasso, com BPM
// Tom: G · 120 BPM · 4/4
//
// [0:00]  | G | D/F# | Em | C D |
```

Quando o andamento é confiável (`tempo.quantized`), cada acorde ganha `bar` (compasso), `beat` (tempo dentro do compasso) e `beats` (duração em tempos), e as trocas de acorde só acontecem em batidas da grade.

Opções (todas opcionais):

| Opção | Padrão | O que faz |
|---|---|---|
| `vocabulary` | `'completo'` | `'basico'` = só maiores e menores; `'completo'` inclui 7, 7M, m7, °, sus4, 7sus4 |
| `notation` | `'br'` | `'br'` → C7M, C° · `'intl'` → Cmaj7, Cdim |
| `detectBass` | `true` | mostra inversões (D/F#) quando o baixo está claro |
| `minDuration` | `0.5` | acorde mais curto aceito, em segundos |
| `stickiness` | `0.95` | maior = menos trocas de acorde |
| `smoothing` | `1.0` | janela (s) que ignora notas rápidas da melodia |
| `tempo` | `true` | estima o BPM e encaixa os acordes em compassos |
| `bpm` / `firstBeat` | — | andamento (e instante de uma batida) já conhecidos; pula a estimativa |
| `dominantRule` | `true` | `X7` só fica se resolve uma quarta acima (E7 → A) ou é o V do tom; senão vira tríade. Corta "7 na tônica fora de hora" |
| `beatsPerBar` | `4` | tempos por compasso |

Tipos TypeScript em `src/index.d.ts`.

**No Homero (React Native / Expo):** o detector só precisa das amostras de áudio (`Float32Array`) e da taxa de amostragem. Na web, use `decodeAudioData` como acima. No celular, é preciso uma biblioteca que decodifique o MP3 em amostras; o detector em si funciona igual.

## Como funciona

1. **Reduz o áudio** para ~11 kHz (filtro passa-baixa + decimação).
2. **Espectro em janelas** de ~0,37 s (FFT), com picos refinados por interpolação.
3. **Afinação**: mede o quanto a gravação está fora do lá 440 Hz e compensa.
4. **Cromagrama**: soma a energia de cada uma das 12 notas, separando agudos (acorde) e graves (baixo).
5. **Filtro de mediana** de ~1 s: notas rápidas da melodia e batidas somem; o acorde sustentado fica.
6. **Comparação com modelos** de cada acorde (incluindo os harmônicos naturais das notas).
7. **Viterbi**: escolhe a sequência mais provável, evitando trocas falsas.
8. **Andamento e compasso**: estima o BPM pelos ataques do áudio, acha a grade de batidas (bumbo e baixo pesam mais) e onde começa o compasso. Com andamento confiável, o Viterbi decide **batida a batida**, e cada acorde cai num compasso e tempo.
9. **Reavalia cada trecho** pela média do trecho inteiro e **detecta inversões** pelo baixo.
10. **Tom** pelo método de Krumhansl, a partir dos acordes encontrados, e escolhe sustenidos ou bemóis conforme o tom.

## Testes

```bash
npm test
```

Gera progressões sintéticas (piano, órgão, banda com bateria e melodia, afinação deslocada, silêncio e ruído, baixo forte) e mede o acerto. Hoje: **16/16 casos aprovados** (11 de acordes, 4 de andamento/compasso e a cifra de "Casinha Branca" como gabarito: 136 BPM, tom de E, 39 acordes no compasso e tempo certos).

## Limites conhecidos

- Foi testado com **áudio sintético**; música real (voz forte, distorção, muitos instrumentos) vai errar mais. O próximo passo é testar com gravações reais e ajustar.
- Acordes com 9, 11, 13 e outras extensões aparecem **simplificados** (ex.: C9 → C7 ou C).
- Assume um único andamento e compasso 4/4 durante a música inteira. Músicas em 3/4, 6/8 ou com mudança de andamento ainda não são tratadas (use `beatsPerBar` para 3/4).
- Nos casos mais difíceis dos testes, uma nota de melodia que dura um tempo inteiro ainda pode virar um acorde extra de 1 tempo (ex.: Gsus4).
