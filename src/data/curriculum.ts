/**
 * Leo Academy — Restructured 5-level music curriculum.
 *
 * Keeps the exact 15 node IDs (cur-<branch>-<1..5>) so existing student
 * progress in Turso/Dexie stays 100% intact while fixing the pedagogical
 * ladder from zero-theory basics to real pop/worship songs and 7th chords.
 *
 * Client-safe: no server code, no secrets.
 */

export type BranchId = "ritmo" | "melodia" | "armonia";
export type LessonStepKind = "sentir" | "escuchar" | "comprender" | "reto";
export type ChordQuality =
  | "maj"
  | "min"
  | "dim"
  | "dim7"
  | "sus2"
  | "sus4"
  | "add9"
  | "maj7"
  | "m7"
  | "dom7";
export type Hand = "left" | "right";

export type RhythmHit = { at: number; hand: Hand };

export type RhythmDrill = {
  kind: "rhythm";
  bpm: number;
  bars: number;
  beatsPerBar?: 3 | 4 | 6;
  hits: RhythmHit[];
  label: string;
};

export type MelodyDrill = {
  kind: "melody";
  mode:
    | "direction"
    | "scale"
    | "interval"
    | "read"
    | "degree"
    | "nashville"
    | "motif"
    | "progression_ear";
  intervals: number[];
  rounds: number;
  baseMidi: number;
  label: string;
  clef?: "treble" | "bass" | "both";
  scaleNotes?: number[];
  fingering?: number[];
  scales?: Array<{
    title: string;
    subtitle: string;
    notes: number[];
    fingering?: number[];
  }>;
  motifs?: number[][];
  readNotes?: number[];
};

export type HarmonyDrill = {
  kind: "harmony";
  mode: "build" | "color" | "progression" | "inversion";
  qualities: ChordQuality[];
  roots: number[];
  rounds: number;
  progression?: Array<{
    roman: string;
    rootPc: number;
    quality: ChordQuality;
    bassPc?: number;
    label?: string;
    midis?: number[];
  }>;
  label: string;
};

export type CurriculumDrill = RhythmDrill | MelodyDrill | HarmonyDrill;

export type CurriculumStep = {
  kind: LessonStepKind;
  title: string;
  prompt: string;
  cue: string;
};

export type CurriculumNode = {
  id: string;
  branch: BranchId;
  level: number;
  title: string;
  subtitle: string;
  minutes: number;
  xp: number;
  concept: string;
  steps: CurriculumStep[];
  drill: CurriculumDrill;
};

export type CurriculumTier = {
  level: number;
  title: string;
  subtitle: string;
  minutes: number;
};

export const BRANCHES: Record<
  BranchId,
  {
    id: BranchId;
    label: string;
    short: string;
    tagline: string;
    color: string;
    glow: string;
    game: string;
  }
> = {
  ritmo: {
    id: "ritmo",
    label: "Ritmo",
    short: "RIT",
    tagline: "El pulso que sostiene toda canción",
    color: "#F2B45C",
    glow: "rgba(242, 180, 92, 0.34)",
    game: "Pulso Neón",
  },
  melodia: {
    id: "melodia",
    label: "Melodía",
    short: "MEL",
    tagline: "El oído, el teclado y la lectura",
    color: "#38BDF8",
    glow: "rgba(56, 189, 248, 0.34)",
    game: "Teclas de Fuego",
  },
  armonia: {
    id: "armonia",
    label: "Armonía",
    short: "ARM",
    tagline: "Los acordes que acompañan tu música",
    color: "#9DB5FF",
    glow: "rgba(157, 181, 255, 0.34)",
    game: "Teclas de Fuego",
  },
};

export const BRANCH_ORDER: BranchId[] = ["ritmo", "melodia", "armonia"];

export const CURRICULUM_TIERS: CurriculumTier[] = [
  {
    level: 1,
    title: "Primeros Pasos",
    subtitle: "Pulso estable, dirección y acordes alegre vs. triste",
    minutes: 10,
  },
  {
    level: 2,
    title: "El Mapa del Piano",
    subtitle: "Corcheas, teclas negras, escala mayor y cifrado C–G–Am–F",
    minutes: 14,
  },
  {
    level: 3,
    title: "Canciones Reales",
    subtitle: "Silencios, oído de intervalos y tu primera progresión",
    minutes: 16,
  },
  {
    level: 4,
    title: "Sonido Profesional",
    subtitle: "Síncopa, lectura en clave de sol, inversiones y Sus4",
    minutes: 18,
  },
  {
    level: 5,
    title: "Nivel Escenario",
    subtitle: "Groove completo, oído pro y séptimas de estudio",
    minutes: 20,
  },
  {
    level: 6,
    title: "Digitación y Pulso",
    subtitle: "Compás de 3/4, paso del pulgar y tríadas diatónicas de Do",
    minutes: 18,
  },
  {
    level: 7,
    title: "Mano Izquierda",
    subtitle: "Bajo y acorde, Clave de Fa y relativa menor (Am)",
    minutes: 20,
  },
  {
    level: 8,
    title: "Tonalidad de Sol",
    subtitle: "Backbeat pop, escala de Sol Mayor con Fa# y círculo G–D–Em–C",
    minutes: 20,
  },
  {
    level: 9,
    title: "Tonalidad de Fa",
    subtitle: "Arpegio en corcheas, escala de Fa (Sib) y círculo F–C–Dm–Bb",
    minutes: 22,
  },
  {
    level: 10,
    title: "Enlace de Acordes",
    subtitle: "Cambio limpio al 1, Re Mayor en doble clave e inversiones reales",
    minutes: 24,
  },
  {
    level: 11,
    title: "Compás 6/8 y Colores Abiertos",
    subtitle: "Pulso compuesto 6/8, oído de grados y acordes add9 / sus2",
    minutes: 22,
  },
  {
    level: 12,
    title: "Independencia y Bajos",
    subtitle: "Bajo firme + síncopa, pentatónicas y slash chords (G/B, C/G)",
    minutes: 24,
  },
  {
    level: 13,
    title: "Tonalidades con Sostenidos",
    subtitle: "Semicorcheas pop/funk, escalas de La y Mi Mayor y progresiones",
    minutes: 24,
  },
  {
    level: 14,
    title: "Sistema Nashville",
    subtitle: "Dinámicas verso/coro, grados 1-4-5-6m y transposición en vivo",
    minutes: 26,
  },
  {
    level: 15,
    title: "Rellenos y Dominantes",
    subtitle: "Cortes de banda, dictado melódico de oído y dominantes secundarios",
    minutes: 28,
  },
  {
    level: 16,
    title: "Armonía Moderna",
    subtitle: "Anticipación armónica, fraseo pentatónico y voicings abiertos",
    minutes: 24,
  },
  {
    level: 17,
    title: "Tonalidades con Bemoles",
    subtitle: "Groove Neo-Soul, escalas de Sib/Mib Mayor y ii–V–I con séptimas",
    minutes: 26,
  },
  {
    level: 18,
    title: "Color, Blues y Paso",
    subtitle: "Acompañamiento solista, escala de Blues y acordes dim7 de paso",
    minutes: 26,
  },
  {
    level: 19,
    title: "Oído Avanzado e Intercambio",
    subtitle: "Precisión de estudio, oído de progresiones e intercambio modal IVm",
    minutes: 28,
  },
  {
    level: 20,
    title: "Proyecto Final · Escenario Pro",
    subtitle: "Dominio de concierto, solo pregunta-respuesta y rearmonización pro",
    minutes: 30,
  },
];

export type CurriculumModule = {
  moduleNumber: number;
  title: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
};

export const CURRICULUM_MODULES: CurriculumModule[] = [
  {
    moduleNumber: 1,
    title: "Módulo 1 · Fundamentos",
    subtitle: "Niveles 1 al 5",
    startLevel: 1,
    endLevel: 5,
  },
  {
    moduleNumber: 2,
    title: "Módulo 2 · Teclado y Escalas",
    subtitle: "Niveles 6 al 10",
    startLevel: 6,
    endLevel: 10,
  },
  {
    moduleNumber: 3,
    title: "Módulo 3 · Banda y Canciones",
    subtitle: "Niveles 11 al 15",
    startLevel: 11,
    endLevel: 15,
  },
  {
    moduleNumber: 4,
    title: "Módulo 4 · Nivel Pro",
    subtitle: "Niveles 16 al 20",
    startLevel: 16,
    endLevel: 20,
  },
];

export const CHORD_QUALITIES: Record<
  ChordQuality,
  {
    label: string;
    short: string;
    intervals: number[];
    emotion: "alegre" | "melancólico" | "tenso" | "suspendido";
    formula: string;
    glyph: string;
  }
> = {
  maj: {
    label: "Mayor",
    short: "",
    intervals: [0, 4, 7],
    emotion: "alegre",
    formula: "0 · 4 · 7",
    glyph: "☀",
  },
  min: {
    label: "Menor",
    short: "m",
    intervals: [0, 3, 7],
    emotion: "melancólico",
    formula: "0 · 3 · 7",
    glyph: "☂",
  },
  dim: {
    label: "Disminuido",
    short: "dim",
    intervals: [0, 3, 6],
    emotion: "tenso",
    formula: "0 · 3 · 6",
    glyph: "⚡",
  },
  dim7: {
    label: "Disminuido 7",
    short: "dim7",
    intervals: [0, 3, 6, 9],
    emotion: "tenso",
    formula: "0 · 3 · 6 · 9",
    glyph: "❖",
  },
  sus4: {
    label: "Sus4",
    short: "sus4",
    intervals: [0, 5, 7],
    emotion: "suspendido",
    formula: "0 · 5 · 7",
    glyph: "◌",
  },
  sus2: {
    label: "Sus2",
    short: "sus2",
    intervals: [0, 2, 7],
    emotion: "suspendido",
    formula: "0 · 2 · 7",
    glyph: "◇",
  },
  add9: {
    label: "Add9",
    short: "add9",
    intervals: [0, 2, 4, 7],
    emotion: "alegre",
    formula: "0 · 2 · 4 · 7",
    glyph: "✧",
  },
  maj7: {
    label: "Mayor 7",
    short: "maj7",
    intervals: [0, 4, 7, 11],
    emotion: "alegre",
    formula: "0 · 4 · 7 · 11",
    glyph: "✦",
  },
  m7: {
    label: "Menor 7",
    short: "m7",
    intervals: [0, 3, 7, 10],
    emotion: "melancólico",
    formula: "0 · 3 · 7 · 10",
    glyph: "☾",
  },
  dom7: {
    label: "Dominante 7",
    short: "7",
    intervals: [0, 4, 7, 10],
    emotion: "tenso",
    formula: "0 · 4 · 7 · 10",
    glyph: "⚑",
  },
};

export const EMOTION_META: Record<
  "alegre" | "melancólico" | "tenso" | "suspendido",
  { label: string; glyph: string; color: string; copy: string }
> = {
  alegre: {
    label: "Alegre",
    glyph: "☀",
    color: "#F2B45C",
    copy: "Luminoso, abierto, con energía.",
  },
  melancólico: {
    label: "Triste / Melancólico",
    glyph: "☂",
    color: "#7C9CFF",
    copy: "Íntimo, emotivo, reflexivo.",
  },
  tenso: {
    label: "Tenso",
    glyph: "⚡",
    color: "#FB7185",
    copy: "Pide resolverse al siguiente acorde.",
  },
  suspendido: {
    label: "Suspendido",
    glyph: "◌",
    color: "#38BDF8",
    copy: "Flota en el aire antes de descansar.",
  },
};

const step = (
  kind: LessonStepKind,
  title: string,
  prompt: string,
  cue: string,
): CurriculumStep => ({ kind, title, prompt, cue });

const rhythm = (
  bpm: number,
  label: string,
  hits: RhythmHit[],
  bars = 4,
  beatsPerBar: 3 | 4 | 6 = 4,
): RhythmDrill => ({
  kind: "rhythm",
  bpm,
  bars,
  beatsPerBar,
  hits,
  label,
});

const melody = (
  mode: MelodyDrill["mode"],
  intervals: number[],
  rounds: number,
  baseMidi: number,
  label: string,
  extra?: Partial<
    Omit<MelodyDrill, "kind" | "mode" | "intervals" | "rounds" | "baseMidi" | "label">
  >,
): MelodyDrill => ({
  kind: "melody",
  mode,
  intervals,
  rounds,
  baseMidi,
  label,
  ...extra,
});

const harmony = (
  mode: HarmonyDrill["mode"],
  qualities: ChordQuality[],
  roots: number[],
  rounds: number,
  label: string,
  progression?: HarmonyDrill["progression"],
): HarmonyDrill => ({
  kind: "harmony",
  mode,
  qualities,
  roots,
  rounds,
  label,
  progression,
});

const node = (
  branch: BranchId,
  level: number,
  title: string,
  subtitle: string,
  concept: string,
  minutes: number,
  xp: number,
  steps: CurriculumStep[],
  drill: CurriculumDrill,
): CurriculumNode => ({
  id: `cur-${branch}-${level}`,
  branch,
  level,
  title,
  subtitle,
  concept,
  minutes,
  xp,
  steps,
  drill,
});

export const CURRICULUM_NODES: CurriculumNode[] = [
  /* ================================================================== LEVEL 1 */
  node(
    "ritmo",
    1,
    "El latido (Negras)",
    "Pulso constante · 76 BPM",
    "Cada negra dura 1 pulso exacto: 1 · 2 · 3 · 4 sin adelantarte.",
    10,
    120,
    [
      step("sentir", "El cuerpo primero", "Marca el pulso con el pie como un reloj tranquilo.", "1 · 2 · 3 · 4 constante."),
      step("escuchar", "Escucha los 4 golpes", "Fíjate en el espacio idéntico entre cada golpe.", "El pulso no corre."),
      step("comprender", "La negra = 1 tiempo", "Cada círculo del compás representa una negra (♩).", "4 negras llenan un compás."),
      step("reto", "Sostén el latido", "Responde 4 compases seguidos manteniendo el tiempo firme.", "Escucha primero, responde después."),
    ],
    rhythm(76, "Negras constantes", [
      { at: 0, hand: "left" },
      { at: 1, hand: "right" },
      { at: 2, hand: "left" },
      { at: 3, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    1,
    "Teclado y dirección",
    "¿La nota sube o baja?",
    "Antes de leer nombres, tu oído reconoce si una melodía sube hacia la derecha o baja hacia la izquierda.",
    10,
    120,
    [
      step("sentir", "Hacia arriba o abajo", "En el piano, la derecha suena más aguda y la izquierda más grave.", "Derecha = agudo · Izquierda = grave."),
      step("escuchar", "Dos notas seguidas", "Escucha el par de notas y decide al instante si la segunda subió o bajó.", "Confía en tu oído."),
      step("comprender", "Contorno melódico", "Toda canción se construye combinando subidas y bajadas.", "Sube (↑) vs. Baja (↓)."),
      step("reto", "Entrena tu dirección", "Identifica 6 pares de notas seguidos sin adivinar.", "Puedes repetir el audio si dudas."),
    ],
    melody("direction", [2, 4, 5, 7, 12], 6, 60, "Dirección melódica"),
  ),
  node(
    "armonia",
    1,
    "Alegre vs. Triste",
    "Acorde Mayor y Menor (C vs Cm)",
    "Una sola tecla cambia toda la emoción: bajar la nota del medio 1 semitono convierte un acorde alegre (Mayor) en triste (Menor).",
    10,
    120,
    [
      step("sentir", "Emoción primero", "Mayor suena luminoso y abierto; Menor suena íntimo y nostálgico.", "Solo cambia la nota del medio."),
      step("escuchar", "Oído emocional", "Escucha 4 acordes y distingue si suenan alegres o tristes.", "Sol vs. Lluvia."),
      step("comprender", "El semitono mágico", "Do Mayor usa Mi (tecla blanca); Do menor baja a Mi♭ (tecla negra).", "0·4·7 vs 0·3·7."),
      step("reto", "Construye ambos", "Arma Do Mayor y Do menor en el piano con teclas negras.", "Siente el cambio al instante."),
    ],
    harmony("color", ["maj", "min"], [0, 5, 7], 4, "Mayor vs. menor"),
  ),

  /* ================================================================== LEVEL 2 */
  node(
    "ritmo",
    2,
    "Corcheas que corren",
    "Doble pulso (ta-ka) · 84 BPM",
    "Una corchea (♫) parte cada tiempo en dos mitades exactas: dos golpes por cada paso del pie.",
    14,
    150,
    [
      step("sentir", "Dos sílabas por tiempo", "Di «ta-ka» en cada tiempo mientras tu pie marca la negra.", "Ta-ka · ta-ka · ta-ka · ta-ka."),
      step("escuchar", "Doble densidad", "Escucha los 8 golpes parejos dentro de 4 tiempos.", "Parejo, sin atropellar."),
      step("comprender", "8 corcheas = 4 negras", "Cada pareja de corcheas cabe en el mismo tiempo que una negra.", "♫ = 2 golpes por tiempo."),
      step("reto", "Corcheas limpias", "Repite 4 compases de corcheas parejas a 84 BPM.", "Muñeca relajada."),
    ],
    rhythm(84, "Corcheas continuas", [
      { at: 0, hand: "left" },
      { at: 0.5, hand: "right" },
      { at: 1, hand: "left" },
      { at: 1.5, hand: "right" },
      { at: 2, hand: "left" },
      { at: 2.5, hand: "right" },
      { at: 3, hand: "left" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    2,
    "Teclas negras y Escala Mayor",
    "Tonos, semitonos y sostenidos (#)",
    "La escala mayor siempre sigue la misma fórmula de saltos (T–T–S–T–T–T–S). Por eso en Sol Mayor aparece tu primera tecla negra: Fa#.",
    14,
    150,
    [
      step("sentir", "Sube la escalera", "Escucha cómo la escala mayor suena completa y resuelta al llegar arriba.", "Do–Re–Mi–Fa–Sol–La–Si–Do."),
      step("escuchar", "Tono vs. Semitono", "Un semitono es la tecla vecina inmediata (blanca o negra); un tono salta una tecla.", "Fórmula: T–T–S–T–T–T–S."),
      step("comprender", "¿Para qué sirven las negras?", "Cuando cambias de tonalidad (como Sol Mayor), necesitas Fa# para mantener el mismo sonido.", "Fa# es la tecla negra después de Fa."),
      step("reto", "Toca Do y Sol Mayor", "Toca primero Do Mayor y luego Sol Mayor usando Fa#.", "La fórmula nunca cambia."),
    ],
    melody("scale", [0, 2, 4, 5, 7, 9, 11, 12], 2, 60, "Escalas de Do y Sol"),
  ),
  node(
    "armonia",
    2,
    "Los 4 Acordes Mágicos",
    "Cifrado americano: C · G · Am · F",
    "Con solo 4 acordes (C, G, Am y F) puedes acompañar cientos de canciones pop, baladas y worship.",
    14,
    150,
    [
      step("sentir", "El lenguaje universal", "En todo el mundo se usa el cifrado americano: C=Do, G=Sol, Am=La menor, F=Fa.", "La «m» significa menor."),
      step("escuchar", "Cuatro colores", "Escucha cómo cada acorde tiene su propia personalidad dentro de Do Mayor.", "C · G · Am · F."),
      step("comprender", "Salta una tecla blanca", "En tonalidad de Do, los 4 acordes se arman en teclas blancas saltando una tecla entre notas.", "Raíz + 3ª + 5ª."),
      step("reto", "Arma los 4 acordes", "Construye C, G, Am y F en el piano hasta dominarlos.", "Base de cientos de canciones."),
    ],
    harmony(
      "build",
      ["maj", "maj", "min", "maj"],
      [0, 7, 9, 5],
      4,
      "C · G · Am · F",
      [
        { roman: "I", rootPc: 0, quality: "maj" },
        { roman: "V", rootPc: 7, quality: "maj" },
        { roman: "vi", rootPc: 9, quality: "min" },
        { roman: "IV", rootPc: 5, quality: "maj" },
      ],
    ),
  ),

  /* ================================================================== LEVEL 3 */
  node(
    "ritmo",
    3,
    "Silencios y Grooves",
    "Respiración rítmica · 86 BPM",
    "En la música el silencio (𝄽) también se cuenta: dejar un tiempo vacío crea groove y hace que el siguiente golpe tenga fuerza.",
    16,
    180,
    [
      step("sentir", "Tocar el aire", "Deja el tiempo vacío sin parar de contar 1–2–3–4 por dentro.", "El silencio se mide."),
      step("escuchar", "¿Dónde respira el compás?", "Escucha el groove y ubica el hueco donde no hay golpe.", "Un silencio no es un error."),
      step("comprender", "Negras + corcheas + silencio", "Combina golpes dobles y huecos para sonar musical, no robótico.", "No rellenes el hueco."),
      step("reto", "Groove con aire", "Repite 4 compases respetando cada silencio.", "Siente el espacio."),
    ],
    rhythm(86, "Groove con silencios", [
      { at: 0, hand: "left" },
      { at: 1, hand: "right" },
      { at: 1.5, hand: "left" },
      { at: 3, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    3,
    "Oído de Intervalos",
    "Reconoce 2ª, 3ª, 5ª y 8ª",
    "Un intervalo es la distancia entre dos notas. Reconocer 2ª, 3ª, 5ª y 8ª de oído te permite sacar melodías sin partitura.",
    16,
    180,
    [
      step("sentir", "Distancias con personalidad", "La 2ª camina al lado, la 3ª canta dulce, la 5ª suena épica y la 8ª duplica la nota.", "Asocia cada salto con su sensación."),
      step("escuchar", "Escucha el salto", "Oirás dos notas seguidas. Elige qué distancia las separa.", "2ª · 3ª · 5ª · 8ª."),
      step("comprender", "Semitonos clave", "2ª = 2 · 3ª = 4 · 5ª = 7 · Octava = 12 semitonos.", "Mide el espacio, no adivines."),
      step("reto", "6 saltos de oído", "Identifica 6 intervalos seguidos y mira dónde caen en el piano.", "Entrenamiento real de oído."),
    ],
    melody("interval", [2, 4, 7, 12], 6, 60, "2ª · 3ª · 5ª · 8ª"),
  ),
  node(
    "armonia",
    3,
    "Tu Primera Progresión",
    "Enlaza C → G → Am → F en vivo",
    "Ahora conectas los 4 Acordes Mágicos uno tras otro (I–V–vi–IV) para acompañar canciones reales de principio a fin.",
    16,
    180,
    [
      step("sentir", "El círculo que no para", "C abre, G empuja, Am emociona y F te devuelve a casa.", "I – V – vi – IV."),
      step("escuchar", "Escucha la progresión", "Oye los 4 acordes juntos: seguro ya conoces decenas de canciones así.", "Base del pop y worship."),
      step("comprender", "Enlace fluido", "Arma cada acorde en orden y siente cómo cambia la energía de la canción.", "C → G → Am → F."),
      step("reto", "Toca la progresión", "Completa los 4 acordes y escúchalos sonar juntos sobre la batería.", "Tu primera canción real."),
    ],
    harmony(
      "progression",
      ["maj", "maj", "min", "maj"],
      [0, 7, 9, 5],
      4,
      "C → G → Am → F",
      [
        { roman: "I", rootPc: 0, quality: "maj" },
        { roman: "V", rootPc: 7, quality: "maj" },
        { roman: "vi", rootPc: 9, quality: "min" },
        { roman: "IV", rootPc: 5, quality: "maj" },
      ],
    ),
  ),

  /* ================================================================== LEVEL 4 */
  node(
    "ritmo",
    4,
    "Síncopa y contratiempo",
    "Acentos fuera del tiempo · 90 BPM",
    "La síncopa acentúa el «y» entre tiempos (0.5, 1.5, 2.5): es el secreto del sabor moderno en pop, funk y música latina.",
    18,
    210,
    [
      step("sentir", "Empuja el tiempo", "El pie marca 1–2–3–4, pero tu mano golpea justo antes del tiempo siguiente.", "El acento vive en el hueco."),
      step("escuchar", "Escucha el rebote", "Nota cómo los golpes entre tiempos hacen que el ritmo baile.", "Síncopa = acento desplazado."),
      step("comprender", "Subdivisión mental", "Cuenta «1-y-2-y-3-y-4-y» para clavar los contratiempos exactos.", "El pulso interno manda."),
      step("reto", "Groove sincopado", "Repite 4 compases con contratiempos limpios a 90 BPM.", "Sin apresurar el 1."),
    ],
    rhythm(90, "Síncopas modernas", [
      { at: 0, hand: "left" },
      { at: 0.5, hand: "right" },
      { at: 1.5, hand: "left" },
      { at: 2, hand: "right" },
      { at: 2.5, hand: "left" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    4,
    "Lectura en Clave de Sol",
    "Pentagrama real sin miedo",
    "Cada línea y espacio del pentagrama corresponde a una tecla exacta del piano. Empieza desde Do central (con su línea extra) hasta Do agudo.",
    18,
    210,
    [
      step("sentir", "Ojo conectado a la mano", "Si la bolita sube en el pentagrama, tu dedo sube hacia la derecha del piano.", "Altura visual = altura sonora."),
      step("escuchar", "Mira y escucha", "Cada nota que aciertes suena en el piano para unir vista y oído.", "Líneas: Mi–Sol–Si–Re–Fa."),
      step("comprender", "Puntos de anclaje", "Memoriza Do (abajo con línea), Sol (2ª línea) y Do agudo (3er espacio).", "3 anclas = lees todo."),
      step("reto", "8 notas en pentagrama", "Ubica 8 notas reales del pentagrama en el teclado.", "Lectura limpia y segura."),
    ],
    melody("read", [0, 2, 4, 5, 7, 9, 11, 12], 8, 60, "Lectura en clave de sol"),
  ),
  node(
    "armonia",
    4,
    "Inversiones y Sus4",
    "Toca sin saltar la mano + color",
    "Invertir un acorde es cambiar el orden de sus notas para mover los dedos lo mínimo posible. Y el Sus4 reemplaza la 3ª por la 4ª para crear tensión dulce.",
    18,
    210,
    [
      step("sentir", "Menos salto, mejor sonido", "Los pianistas pro no saltan por todo el teclado: mantienen notas en común.", "Economía de movimiento."),
      step("escuchar", "El suspiro del Sus4", "Escucha cómo Csus4 (Do–Fa–Sol) pide caer suavemente a Do Mayor (Do–Mi–Sol).", "Fa cae a Mi."),
      step("comprender", "1ª inversión", "En Do Mayor (Do–Mi–Sol), pasa el Do arriba y obtienes Mi–Sol–Do: mismo acorde, mano más cerca.", "Mismas 3 notas, otro orden."),
      step("reto", "Inversiones y Sus4", "Construye Csus4, resuelve a C, y arma inversiones limpias.", "Sonido profesional al instante."),
    ],
    harmony("inversion", ["sus4", "maj", "min"], [0, 5, 7], 4, "Inversiones y Sus4"),
  ),

  /* ================================================================== LEVEL 5 */
  node(
    "ritmo",
    5,
    "Groove completo",
    "Negras, corcheas, silencios y síncopas · 94 BPM",
    "Unes todo el lenguaje rítmico del pensum en un solo groove de escenario a 94 BPM.",
    20,
    260,
    [
      step("sentir", "Pulso de banda", "Siente el compás entero como una frase musical, no como golpes sueltos.", "Todo cabe en 4 tiempos."),
      step("escuchar", "Escucha el patrón final", "Identifica dónde van las corcheas rápidas y dónde respira el silencio.", "Precisión y soltura."),
      step("comprender", "Lenguaje completo", "Combinas negras, corcheas y contratiempos en una misma línea.", "Nivel escenario."),
      step("reto", "Groove de concierto", "Sella 4 compases completos a 94 BPM.", "Constancia de principio a fin."),
    ],
    rhythm(94, "Groove de concierto", [
      { at: 0, hand: "left" },
      { at: 0.5, hand: "right" },
      { at: 1.5, hand: "left" },
      { at: 2, hand: "right" },
      { at: 2.5, hand: "left" },
      { at: 3, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    5,
    "Oído Pro",
    "Todos los intervalos (subiendo y bajando)",
    "Domina 2ª, 3ª menor, 3ª mayor, 4ª, 5ª y octava tanto subiendo como bajando para sacar cualquier canción de oído.",
    20,
    260,
    [
      step("sentir", "Canta el salto", "Tararea la distancia antes de responder: tu voz confirma lo que oyes.", "Oído activo."),
      step("escuchar", "Sube o baja", "Ahora los intervalos pueden ir hacia arriba o hacia abajo.", "Mide la distancia, no la dirección."),
      step("comprender", "Mapa completo", "2ª (2), 3ªm (3), 3ªM (4), 4ª (5), 5ª (7) y 8ª (12).", "Tu brújula melódica."),
      step("reto", "8 intervalos de élite", "Supera 8 intervalos variados con precisión de estudio.", "Listo para sacar canciones."),
    ],
    melody("interval", [2, 3, 4, 5, 7, 12], 8, 60, "Todos los intervalos"),
  ),
  node(
    "armonia",
    5,
    "Séptimas de estudio",
    "Cmaj7 → G7 → Am7 → Fmaj7 (4 voces)",
    "Agregar una cuarta nota (la 7ª) transforma una progresión simple en sonido cálido de estudio, worship moderno y jazz pop.",
    20,
    260,
    [
      step("sentir", "Cuatro voces, otro mundo", "Tres notas suenan sólidas; cuatro notas suenan cálidas, cinematográficas y profesionales.", "La 7ª abre el color."),
      step("escuchar", "Tres sabores de 7ª", "Maj7 brilla, m7 abraza y Dominante 7 empuja fuerte hacia el regreso.", "Maj7 · 7 · m7."),
      step("comprender", "La fórmula de 4 notas", "Construye las 4 teclas reales de cada acorde en el teclado completo.", "Cmaj7 · G7 · Am7 · Fmaj7."),
      step("reto", "Progresión con 7mas", "Arma los 4 acordes de cuatro voces y escúchalos sonar juntos.", "Graduación armónica."),
    ],
    harmony(
      "progression",
      ["maj7", "dom7", "m7"],
      [0],
      4,
      "Cmaj7 → G7 → Am7 → Fmaj7",
      [
        { roman: "Imaj7", rootPc: 0, quality: "maj7" },
        { roman: "V7", rootPc: 7, quality: "dom7" },
        { roman: "vim7", rootPc: 9, quality: "m7" },
        { roman: "IVmaj7", rootPc: 5, quality: "maj7" },
      ],
    ),
  ),

  /* ============================================================== NIVEL 6 */
  node(
    "ritmo",
    6,
    "Compás de 3/4 · Vals",
    "Pulso ternario de negras y blancas (80 BPM)",
    "No toda música cuenta hasta cuatro: el vals y muchas baladas cuentan en grupos de 3 (1·2·3) con peso claro en el tiempo 1.",
    16,
    240,
    [
      step("sentir", "Siente el balanceo", "Cuenta 1–2–3 como un péndulo: fuerte en el 1, liviano en el 2 y el 3.", "1 fuerte · 2 y 3 suaves."),
      step("escuchar", "Tres pulsos por compás", "Escucha el clic marcado solo cada tres tiempos.", "UM · pa · pa."),
      step("comprender", "Negras y blancas en 3/4", "Una blanca ocupa dos pulsos y la negra cierra el compás.", "Pulso ternario limpio."),
      step("reto", "4 compases de Vals", "Sostén el 3/4 sin volver a pensar en cuatro.", "Tu nuevo compás."),
    ],
    rhythm(
      80,
      "Compás 3/4 · 80 BPM",
      [
        { at: 0, hand: "left" },
        { at: 1, hand: "right" },
        { at: 2, hand: "right" },
      ],
      4,
      3,
    ),
  ),
  node(
    "melodia",
    6,
    "Paso del pulgar · Do Mayor",
    "Digitación real 1-2-3-1-2-3-4-5",
    "Como tienes 5 dedos y la escala tiene 8 notas, el pulgar (1) pasa por debajo del dedo 3 para continuar sin cortes.",
    18,
    250,
    [
      step("sentir", "Mano derecha relajada", "Dedos numerados del pulgar (1) al meñique (5).", "1=Pulgar · 5=Meñique."),
      step("escuchar", "Legato sin saltos", "La nota Mi (dedo 3) conecta suave con Fa (dedo 1).", "Cruce invisible."),
      step("comprender", "La fórmula 1-2-3 · 1-2-3-4-5", "Do(1) Re(2) Mi(3) → pasa pulgar a Fa(1) Sol(2) La(3) Si(4) Do(5).", "Guía de dedos en pantalla."),
      step("reto", "Escala fluida en modo atril", "Toca toda la escala respetando la digitación real.", "Base de todo pianista."),
    ],
    melody("scale", [2, 2, 1, 2, 2, 2, 1], 1, 60, "Do Mayor · Digitación 1-2-3-1-2-3-4-5", {
      scaleNotes: [60, 62, 64, 65, 67, 69, 71, 72],
      fingering: [1, 2, 3, 1, 2, 3, 4, 5],
    }),
  ),
  node(
    "armonia",
    6,
    "Tríadas de Do Mayor",
    "Los 6 acordes diatónicos (C·Dm·Em·F·G·Am)",
    "Con solo teclas blancas nacen tres acordes mayores (I, IV, V) y tres menores (ii, iii, vi): la paleta completa de Do Mayor.",
    18,
    260,
    [
      step("sentir", "Familia de 6 acordes", "Cada nota de la escala sostiene un acorde con su propia personalidad.", "Mayores y menores vecinos."),
      step("escuchar", "Mayores vs. menores", "C, F y G brillan; Dm, Em y Am dan profundidad emotiva.", "Contraste diatónico."),
      step("comprender", "Salto de tecla por medio", "Desde cualquier nota de Do, salta una blanca sí y una no.", "Forma fija de la mano."),
      step("reto", "Arma los 6 acordes", "Construye C, Dm, Em, F, G y Am seguidos.", "Mapa armónico completo."),
    ],
    harmony(
      "build",
      ["maj", "min"],
      [0, 2, 4, 5, 7, 9],
      6,
      "C · Dm · Em · F · G · Am",
      [
        { roman: "I", rootPc: 0, quality: "maj" },
        { roman: "ii", rootPc: 2, quality: "min" },
        { roman: "iii", rootPc: 4, quality: "min" },
        { roman: "IV", rootPc: 5, quality: "maj" },
        { roman: "V", rootPc: 7, quality: "maj" },
        { roman: "vi", rootPc: 9, quality: "min" },
      ],
    ),
  ),

  /* ============================================================== NIVEL 7 */
  node(
    "ritmo",
    7,
    "Bajo y acorde",
    "Bajo en tiempo 1 + acorde en 2–3–4 (82 BPM)",
    "El acompañamiento clásico de piano separa el peso del bajo en el tiempo 1 y los pulsos ligeros del acorde en 2, 3 y 4.",
    18,
    260,
    [
      step("sentir", "Gravedad en el 1", "La mano izquierda apoya el bajo profundo al inicio de cada compás.", "1 grave · 2-3-4 ligeros."),
      step("escuchar", "Diálogo entre registros", "Oye el bombo grave en el 1 y la respuesta arriba en 2, 3 y 4.", "Acompañamiento real."),
      step("comprender", "Patrón 1 + 2–3–4", "Base de baladas, boleros suaves y piano pop.", "Estabilidad de banda."),
      step("reto", "4 compases de acompañamiento", "Marca cada tiempo sin acelerar las negras.", "Control izquierdo."),
    ],
    rhythm(82, "Bajo y acorde · 82 BPM", [
      { at: 0, hand: "left" },
      { at: 1, hand: "right" },
      { at: 2, hand: "right" },
      { at: 3, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    7,
    "Lectura en Clave de Fa",
    "Lee Do3 a Do4 para tu mano izquierda",
    "La Clave de Fa ubica los dos puntos alrededor de la 4ª línea (Fa3) para leer con claridad las notas graves de la mano izquierda.",
    20,
    270,
    [
      step("sentir", "El territorio grave", "Todo lo que está debajo del Do central vive en Clave de Fa.", "Zona izquierda del piano."),
      step("escuchar", "Dos puntos en Fa3", "La 4ª línea es Fa3; arriba suben Sol3, La3, Si3 y Do4.", "Referencia visual exacta."),
      step("comprender", "Espacios C-E-G", "2º espacio es Do3, 3º Mi3, 4º Sol3 y arriba en línea adicional está Do4.", "Lee sin contar líneas."),
      step("reto", "8 lecturas en Clave de Fa", "Identifica y toca cada nota de Do3 a Do4 (o en Modo Atril).", "Independencia izquierda."),
    ],
    melody("read", [], 8, 48, "Clave de Fa · Do3–Do4", {
      clef: "bass",
      readNotes: [48, 50, 52, 53, 55, 57, 59, 60],
    }),
  ),
  node(
    "armonia",
    7,
    "Relativa menor · La menor",
    "Am → F → C → G con centro emocional menor",
    "Do Mayor y La menor comparten exactamente las mismas teclas blancas, pero empezar y descansar en Am cambia por completo la historia.",
    20,
    280,
    [
      step("sentir", "El hermano menor de Do", "Mismas notas, distinto hogar: todo gravita hacia La menor.", "Centro tonal en Am."),
      step("escuchar", "Color cinematográfico", "Am → F → C → G es una de las ruedas más usadas del pop moderno.", "vi · IV · I · V."),
      step("comprender", "De Do a La", "Solo bajas 3 semitonos desde Do para encontrar su relativa menor.", "Relativa menor."),
      step("reto", "Toca Am → F → C → G", "Construye los 4 acordes y escucha la progresión completa.", "Mood épico."),
    ],
    harmony(
      "progression",
      ["maj", "min"],
      [9],
      4,
      "Am → F → C → G",
      [
        { roman: "i", rootPc: 9, quality: "min" },
        { roman: "VI", rootPc: 5, quality: "maj" },
        { roman: "III", rootPc: 0, quality: "maj" },
        { roman: "VII", rootPc: 7, quality: "maj" },
      ],
    ),
  ),

  /* ============================================================== NIVEL 8 */
  node(
    "ritmo",
    8,
    "Backbeat pop y balada",
    "Acento firme en tiempos 2 y 4 (86 BPM)",
    "En la música popular moderna, el groove respira cuando marcas con firmeza los tiempos 2 y 4 sobre un pulso sólido en 1 y 3.",
    18,
    280,
    [
      step("sentir", "El chasquido en 2 y 4", "Donde aplaude el público en un concierto es el backbeat.", "1 · ¡2! · 3 · ¡4!"),
      step("escuchar", "Caja clara en 2 y 4", "Distingue el bombo grave (1 y 3) de la caja firme (2 y 4).", "Groove profesional."),
      step("comprender", "Sin apresurar el 2", "La trampa del backbeat es adelantarse después del 1.", "Espacio y peso."),
      step("reto", "4 compases con backbeat", "Sostén 86 BPM clavando cada acento en su sitio.", "Pulso de banda."),
    ],
    rhythm(86, "Backbeat · 86 BPM", [
      { at: 0, hand: "left" },
      { at: 1, hand: "right" },
      { at: 2, hand: "left" },
      { at: 3, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    8,
    "Escala de Sol Mayor",
    "Siete notas con Fa# y digitación 1-2-3-1-2-3-4-5",
    "Aplicando la fórmula T–T–S–T–T–T–S desde Sol, el séptimo grado necesita subir a Fa♯ (tecla negra) para sonar resuelto hacia Sol.",
    20,
    290,
    [
      step("sentir", "La nota sensible", "Sin Fa♯, la escala suena abierta; con Fa♯ pide llegar a Sol.", "Un solo sostenido: Fa#."),
      step("escuchar", "Brillo de Sol Mayor", "Sol · La · Si · Do · Re · Mi · Fa♯ · Sol.", "Tonalidad luminosa."),
      step("comprender", "Misma digitación", "Pulgar (1) en Sol, cruza debajo del 3 (Si) hacia Do (1) y usa dedo 4 en Fa♯.", "1-2-3 · 1-2-3-4-5."),
      step("reto", "Escala completa de Sol", "Sube hasta Sol sin olvidar la tecla negra Fa♯.", "Tonalidad de G."),
    ],
    melody("scale", [2, 2, 1, 2, 2, 2, 1], 1, 55, "Sol Mayor · Fa#", {
      scaleNotes: [55, 57, 59, 60, 62, 64, 66, 67],
      fingering: [1, 2, 3, 1, 2, 3, 4, 5],
    }),
  ),
  node(
    "armonia",
    8,
    "Círculo de Sol Mayor",
    "G → D → Em → C (con Fa# real en D)",
    "Miles de canciones están en Sol Mayor: al tocar Re Mayor (D), tu dedo medio pisa el Fa♯ de la tonalidad.",
    20,
    300,
    [
      step("sentir", "Nueva casa tonal", "Sol es ahora el I grado (reposo) y D el V (tensión hacia Sol).", "Tonalidad de G."),
      step("escuchar", "El Fa# dentro de Re", "Re · Fa♯ · La le da el empuje mayor necesario para volver a G.", "No toques Fa natural."),
      step("comprender", "La rueda en Sol", "G (I) → D (V) → Em (vi) → C (IV).", "Transposición real."),
      step("reto", "Progresión G → D → Em → C", "Construye los cuatro acordes en pantalla o teclado real.", "Círculo de Sol."),
    ],
    harmony(
      "progression",
      ["maj", "min"],
      [7],
      4,
      "G → D → Em → C",
      [
        { roman: "I", rootPc: 7, quality: "maj", midis: [55, 59, 62] },
        { roman: "V", rootPc: 2, quality: "maj", midis: [62, 66, 69] },
        { roman: "vi", rootPc: 4, quality: "min", midis: [64, 67, 71] },
        { roman: "IV", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
      ],
    ),
  ),

  /* ============================================================== NIVEL 9 */
  node(
    "ritmo",
    9,
    "Arpegio en corcheas",
    "Patrón continuo 1–5–8 en corcheas (84 BPM)",
    "Subdividir el compás en 8 corcheas parejas crea ese colchón fluido de piano balada donde los dedos fluyen sin golpes bruscos.",
    20,
    300,
    [
      step("sentir", "Flujo continuo", "Cada pulso se divide en dos pasos iguales: 1-y 2-y 3-y 4-y.", "8 golpes parejos."),
      step("escuchar", "Oleaje de arpegio", "Los graves arrancan en 1 y 3 mientras el arpegio corre sin huecos.", "Subdivisión constante."),
      step("comprender", "Mano suave y pareja", "Evita acentuar de más las corcheas débiles (los 'y').", "Control de dinámica."),
      step("reto", "4 compases de corcheas", "Mantén los 8 golpes estables a 84 BPM.", "Fluidez de arpegio."),
    ],
    rhythm(84, "Arpegio en corcheas · 84 BPM", [
      { at: 0, hand: "left" },
      { at: 0.5, hand: "right" },
      { at: 1, hand: "right" },
      { at: 1.5, hand: "right" },
      { at: 2, hand: "left" },
      { at: 2.5, hand: "right" },
      { at: 3, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    9,
    "Escala de Fa Mayor",
    "Digitación especial 1-2-3-4-1-2-3-4 con Sib",
    "Porque Si♭ es tecla negra en el 4º grado, el pulgar NO pasa debajo del dedo 3 sino después del dedo 4 en Si♭: regla de oro del piano.",
    22,
    310,
    [
      step("sentir", "Un bemol obligatorio", "Fa Mayor cambia el Si natural por Si♭ para mantener el semitono 3→4.", "Fa · Sol · La · Sib."),
      step("escuchar", "Color cálido de Fa", "Es la tonalidad favorita de muchas baladas y voces graves.", "1 solo bemol: Sib."),
      step("comprender", "Paso después del 4", "Fa(1) Sol(2) La(3) Si♭(4) → pulgar pasa a Do(1) Re(2) Mi(3) Fa(4).", "Digitación 1-2-3-4-1-2-3-4."),
      step("reto", "Toca Fa Mayor completa", "Sigue los números de dedo para evitar torcer la muñeca.", "Tonalidad de F."),
    ],
    melody("scale", [2, 2, 1, 2, 2, 2, 1], 1, 53, "Fa Mayor · Digitación 1-2-3-4-1-2-3-4", {
      scaleNotes: [53, 55, 57, 58, 60, 62, 64, 65],
      fingering: [1, 2, 3, 4, 1, 2, 3, 4],
    }),
  ),
  node(
    "armonia",
    9,
    "Círculo de Fa Mayor",
    "F → C → Dm → Bb usando Sib real",
    "En Fa Mayor el cuarto grado es Si♭ Mayor (Bb): incluye la tecla negra Si♭ como raíz del acorde.",
    22,
    320,
    [
      step("sentir", "El acorde de Sib (Bb)", "Si♭ · Re · Fa suena ancho y cálido como IV grado de Fa.", "La primera negra como raíz."),
      step("escuchar", "F → C → Dm → Bb", "La misma fórmula mágica I–V–vi–IV ahora en Fa.", "Cambia el registro."),
      step("comprender", "Cuidado con el Bb", "Recuerda empezar Bb en la tecla negra justo antes de Si.", "Sib · Re · Fa."),
      step("reto", "Progresión en Fa", "Construye F, C, Dm y Bb con precisión.", "Círculo de Fa."),
    ],
    harmony(
      "progression",
      ["maj", "min"],
      [5],
      4,
      "F → C → Dm → Bb",
      [
        { roman: "I", rootPc: 5, quality: "maj", midis: [65, 69, 72] },
        { roman: "V", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
        { roman: "vi", rootPc: 2, quality: "min", midis: [62, 65, 69] },
        { roman: "IV", rootPc: 10, quality: "maj", midis: [58, 62, 65] },
      ],
    ),
  ),

  /* ============================================================== NIVEL 10 */
  node(
    "ritmo",
    10,
    "Cambio limpio al tiempo 1",
    "Anticipación rítmica sin frenar (88 BPM)",
    "Un cambio de acorde real se prepara en la última corchea ('4 y') para caer en el tiempo 1 del nuevo compás sin perder una milésima de pulso.",
    20,
    320,
    [
      step("sentir", "No frenes en el cambio", "El error número 1 es pausar entre acorde y acorde; el 1 nunca espera.", "El tiempo 1 es sagrado."),
      step("escuchar", "Empuje en el '4 y'", "Siente el último golpe ligero que impulsa al siguiente compás.", "Anticipación limpia."),
      step("comprender", "Fluidez de escenario", "Prefiere soltar un instante antes que llegar tarde al tiempo 1.", "Precisión profesional."),
      step("reto", "4 compases a 88 BPM", "Clava el empuje y cae exacto en cada tiempo 1.", "Pulso de Módulo 2."),
    ],
    rhythm(88, "Cambio al tiempo 1 · 88 BPM", [
      { at: 0, hand: "left" },
      { at: 1, hand: "right" },
      { at: 2, hand: "right" },
      { at: 3, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    10,
    "Re Mayor y doble clave",
    "Escala de D (Fa# + Do#) y lectura Sol + Fa",
    "Re Mayor suma dos teclas negras (Fa♯ y Do♯) y un pianista completo ya alterna entre Clave de Sol y Clave de Fa sin detenerse.",
    24,
    340,
    [
      step("sentir", "Dos teclas negras", "Fa♯ (3ª mayor) y Do♯ (7ª sensible) dan a Re Mayor su brillo orquestal.", "Re · Mi · Fa# · Sol · La · Si · Do# · Re."),
      step("escuchar", "Dos manos, dos claves", "Grave en Clave de Fa y agudo en Clave de Sol forman el gran pentagrama.", "Lectura completa."),
      step("comprender", "Misma digitación clásica", "1-2-3-1-2-3-4-5 pasando el pulgar de Fa♯ (3) a Sol (1).", "Fa# y Do# activos."),
      step("reto", "Escala de Re + doble clave", "Supera la escala de Re Mayor y alterna lecturas en Sol y Fa.", "Dominio melódico."),
    ],
    melody("scale", [2, 2, 1, 2, 2, 2, 1], 1, 62, "Re Mayor + Lectura Sol/Fa", {
      clef: "both",
      scaleNotes: [62, 64, 66, 67, 69, 71, 73, 74],
      fingering: [1, 2, 3, 1, 2, 3, 4, 5],
      readNotes: [48, 64, 53, 67, 55, 71],
    }),
  ),
  node(
    "armonia",
    10,
    "Inversiones aplicadas",
    "C → G (1ª inv) → Am → F (2ª inv) sin saltar",
    "Conducir las voces (voice leading) significa mover los dedos solo 1 o 2 teclas al cambiar de acorde manteniendo notas comunes quietas.",
    24,
    360,
    [
      step("sentir", "Cero saltos bruscos", "Tu mano derecha apenas se desplaza mientras toda la armonía cambia.", "Economía de movimiento."),
      step("escuchar", "Enlace aterciopelado", "Al quedar las voces conectadas, la progresión suena continua como un coro.", "Voice leading real."),
      step("comprender", "Notas puente", "De C a G/B baja Mi→Re y Do→Si manteniendo Sol; luego Am y F2ª mantienen Do.", "Todo cerca de Do central."),
      step("reto", "Enlaza los 4 acordes", "Toca las posiciones exactas de cada inversión sin saltar.", "Graduación Módulo 2."),
    ],
    harmony(
      "inversion",
      ["maj", "min"],
      [0],
      4,
      "C → G (1ª inv) → Am → F (2ª inv)",
      [
        {
          roman: "I",
          rootPc: 0,
          quality: "maj",
          label: "C (Do Mayor · raíz)",
          midis: [60, 64, 67],
        },
        {
          roman: "V6",
          rootPc: 7,
          quality: "maj",
          label: "G (1ª inv · Si–Re–Sol)",
          midis: [59, 62, 67],
        },
        {
          roman: "vi",
          rootPc: 9,
          quality: "min",
          label: "Am (La menor · raíz)",
          midis: [57, 60, 64],
        },
        {
          roman: "IV64",
          rootPc: 5,
          quality: "maj",
          label: "F (2ª inv · Do–Fa–La)",
          midis: [60, 65, 69],
        },
      ],
    ),
  ),

  /* ============================================================== NIVEL 11 */
  node(
    "ritmo",
    11,
    "Pulso en 6/8",
    "Baladas y worship en 1-2-3 · 4-5-6 (132 BPM)",
    "El compás compuesto de 6/8 agrupa seis corcheas en dos bloques de tres: impulso fuerte en el 1 y respiración secundaria en el 4.",
    20,
    340,
    [
      step("sentir", "Dos oleadas por compás", "Cuenta 1-2-3 · 4-5-6 con balanceo suave de balada.", "Fuerte en 1 · Suave en 4."),
      step("escuchar", "Acento en 1 y 4", "Oye el bombo profundo en 1 y el apoyo medio en 4.", "Flujo 6/8 clásico."),
      step("comprender", "Seis corcheas continuas", "A diferencia del 3/4, el 6/8 se siente como dos pulsos divididos en tres.", "1-2-3 · 4-5-6."),
      step("reto", "4 compases en 6/8", "Mantén parejo el flujo de seis tiempos sin acelerar.", "Base de baladas modernas."),
    ],
    rhythm(
      132,
      "Compás 6/8 · 132 BPM",
      [
        { at: 0, hand: "left" },
        { at: 1, hand: "right" },
        { at: 2, hand: "right" },
        { at: 3, hand: "left" },
        { at: 4, hand: "right" },
        { at: 5, hand: "right" },
      ],
      4,
      6,
    ),
  ),
  node(
    "melodia",
    11,
    "Oído de grados · 1, 3 y 5",
    "Reconoce tónica, tercera y quinta dentro del acorde",
    "Un pianista de oído escucha cualquier melodía por su función respecto al acorde base: reposo (1), color (3) o apoyo abierto (5).",
    22,
    350,
    [
      step("sentir", "El hogar es la 1", "La tónica descansa por completo sobre el bajo del acorde.", "Estabilidad total."),
      step("escuchar", "La 3ª da emoción", "Define si el acorde ríe (mayor) o suspira (menor).", "Color expresivo."),
      step("comprender", "La 5ª abre el espacio", "Suena limpia, ancha y flota encima de la tónica.", "Tónica · 3ª · 5ª."),
      step("reto", "6 grados de oído", "Escucha el acorde y distingue si cantó la 1ª, la 3ª o la 5ª.", "Oído funcional."),
    ],
    melody("degree", [0, 4, 7], 6, 60, "Grados 1 · 3 · 5"),
  ),
  node(
    "armonia",
    11,
    "Acordes add9 y sus2",
    "Sonido abierto: Cadd9 · Gsus2 · Fadd9 · Dsus2",
    "Reemplazar o sumar la 2ª/9ª a una tríada abre la sonoridad pop/worship y conecta acordes sin saltos bruscos.",
    22,
    360,
    [
      step("sentir", "El aire de la 9ª", "Un add9 conserva el acorde mayor pero añade un brillo luminoso en el centro.", "Tónica · 2ª · 3ª · 5ª."),
      step("escuchar", "Sus2 sin 3ª", "Gsus2 y Dsus2 quitan la 3ª para flotar neutrales antes de resolver.", "0 · 2 · 7."),
      step("comprender", "Teclas cercanas", "En Do, agregar Re convierte C en Cadd9 al instante.", "Voces modernas."),
      step("reto", "Arma add9 y sus2", "Construye Cadd9, Gsus2, Fadd9 y Dsus2 en pantalla o Modo Atril.", "Paleta contemporánea."),
    ],
    harmony(
      "build",
      ["add9", "sus2"],
      [0, 7, 5, 2],
      4,
      "Cadd9 · Gsus2 · Fadd9 · Dsus2",
      [
        {
          roman: "Iadd9",
          rootPc: 0,
          quality: "add9",
          label: "Cadd9 (Do–Re–Mi–Sol)",
          midis: [60, 62, 64, 67],
        },
        {
          roman: "Vsus2",
          rootPc: 7,
          quality: "sus2",
          label: "Gsus2 (Sol–La–Re)",
          midis: [55, 57, 62],
        },
        {
          roman: "IVadd9",
          rootPc: 5,
          quality: "add9",
          label: "Fadd9 (Fa–Sol–La–Do)",
          midis: [65, 67, 69, 72],
        },
        {
          roman: "IIsus2",
          rootPc: 2,
          quality: "sus2",
          label: "Dsus2 (Re–Mi–La)",
          midis: [62, 64, 69],
        },
      ],
    ),
  ),

  /* ============================================================== NIVEL 12 */
  node(
    "ritmo",
    12,
    "Bajo firme + síncopa",
    "Izquierda estable en tierra y derecha sincopada (86 BPM)",
    "La independencia real aparece cuando la izquierda sostiene los tiempos fuertes (1 y 3) mientras la derecha anticipa entre pulsos.",
    22,
    360,
    [
      step("sentir", "Ancla en izquierda", "No dejes que el bajo se mueva de los tiempos 1 y 3.", "Tierra firme."),
      step("escuchar", "Chispas en el 'y'", "La derecha entra en 1-y y 3-y para darle groove al compás.", "Contrapunto rítmico."),
      step("comprender", "Dos planos distintos", "Piensa en un solo patrón combinado, no en dos cerebros separados.", "Coordinación total."),
      step("reto", "4 compases sincopados", "Sostén los 86 BPM clavando tierra y síncopa.", "Independencia de banda."),
    ],
    rhythm(86, "Bajo firme + síncopa · 86 BPM", [
      { at: 0, hand: "left" },
      { at: 1.5, hand: "right" },
      { at: 2, hand: "left" },
      { at: 3, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    12,
    "Escala Pentatónica",
    "Do Mayor (C–D–E–G–A–C) y La menor (A–C–D–E–G–A)",
    "Con solo cinco notas elegidas sin semitonos disonantes, puedes improvisar melodías y fills que siempre suenan musicales.",
    24,
    370,
    [
      step("sentir", "Cero notas equivocadas", "Al quitar Fa y Si, las cinco notas restantes combinan sobre casi toda la canción.", "Sonido infalible."),
      step("escuchar", "Mayor vs. menor", "Mismas cinco teclas: empieza en Do para brillar o en La para cantar con alma.", "Dos caras pentatónicas."),
      step("comprender", "Paso ágil del pulgar", "Usa la digitación marcada para cubrir toda la octava sin trabarte.", "Fills de piano."),
      step("reto", "Domina ambas pentatónicas", "Toca Pentatónica de Do Mayor y La menor en pantalla o Modo Atril.", "Libertad melódica."),
    ],
    melody("scale", [2, 2, 3, 2, 3], 2, 60, "Pentatónicas C y Am", {
      scales: [
        {
          title: "Pentatónica Mayor de Do",
          subtitle: "Do · Re · Mi · Sol · La · Do (digitación 1-2-3-1-2-5)",
          notes: [60, 62, 64, 67, 69, 72],
          fingering: [1, 2, 3, 1, 2, 5],
        },
        {
          title: "Pentatónica Menor de La",
          subtitle: "La · Do · Re · Mi · Sol · La (digitación 1-2-3-1-2-4)",
          notes: [57, 60, 62, 64, 67, 69],
          fingering: [1, 2, 3, 1, 2, 4],
        },
      ],
    }),
  ),
  node(
    "armonia",
    12,
    "Bajos invertidos · Slash Chords",
    "C → G/B → Am → C/G → F (línea descendente)",
    "En un acorde partido como G/B, la parte izquierda indica el acorde y la derecha exige qué nota grave sostiene el bajo: Do→Si→La→Sol→Fa.",
    24,
    380,
    [
      step("sentir", "Escalera en el bajo", "Escucha cómo la nota más grave camina paso a paso hacia abajo.", "Do → Si → La → Sol → Fa."),
      step("escuchar", "El poder de G/B y C/G", "Mantiene la calidez arriba mientras el bajo dibuja una melodía propia.", "Slash chords reales."),
      step("comprender", "Primera nota obligada", "En G/B la tecla más grave debe ser Si; en C/G debe ser Sol.", "Bajo en raíz alternativa."),
      step("reto", "Enlaza los 5 acordes", "Toca la progresión completa respetando el bajo descendente.", "Sonido cinematográfico."),
    ],
    harmony(
      "progression",
      ["maj", "min"],
      [0],
      5,
      "C → G/B → Am → C/G → F",
      [
        {
          roman: "I",
          rootPc: 0,
          quality: "maj",
          bassPc: 0,
          label: "C (Do · Mi · Sol)",
          midis: [60, 64, 67],
        },
        {
          roman: "V/7",
          rootPc: 7,
          quality: "maj",
          bassPc: 11,
          label: "G/B (Bajo en Si)",
          midis: [59, 62, 67],
        },
        {
          roman: "vi",
          rootPc: 9,
          quality: "min",
          bassPc: 9,
          label: "Am (La · Do · Mi)",
          midis: [57, 60, 64],
        },
        {
          roman: "I/5",
          rootPc: 0,
          quality: "maj",
          bassPc: 7,
          label: "C/G (Bajo en Sol)",
          midis: [55, 60, 64],
        },
        {
          roman: "IV",
          rootPc: 5,
          quality: "maj",
          bassPc: 5,
          label: "F (Fa · La · Do)",
          midis: [53, 57, 60],
        },
      ],
    ),
  ),

  /* ============================================================== NIVEL 13 */
  node(
    "ritmo",
    13,
    "Semicorcheas pop/funk",
    "Subdivisiones ágiles dentro de 4/4 (84 BPM)",
    "Agregar semicorcheas estratégicas ('2 e y') convierte un acompañamiento plano en un groove vivo y articulado.",
    22,
    380,
    [
      step("sentir", "Subdivisión rápida y relajada", "Cuatro golpecitos parejos por pulso sin tensar la muñeca.", "1-e-y-a."),
      step("escuchar", "El rebote del funk pop", "Oye el doble toque ligero antes del tiempo 3.", "Precisión micro-rítmica."),
      step("comprender", "No corras el compás", "Las notas rápidas viven dentro del pulso, no aceleran el metrónomo.", "84 BPM estables."),
      step("reto", "4 compases con semicorcheas", "Clava cada subdivisión rápida en su lugar.", "Agilidad rítmica."),
    ],
    rhythm(84, "Semicorcheas pop/funk · 84 BPM", [
      { at: 0, hand: "left" },
      { at: 1, hand: "right" },
      { at: 1.5, hand: "right" },
      { at: 1.75, hand: "right" },
      { at: 2, hand: "left" },
      { at: 3, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    13,
    "Escalas de La y Mi Mayor",
    "La (Fa♯, Do♯, Sol♯) y Mi Mayor (Fa♯, Do♯, Sol♯, Re♯)",
    "Con tres y cuatro sostenidos, tus dedos suben con naturalidad al relieve de las teclas negras usando la misma digitación clásica 1-2-3-1-2-3-4-5.",
    24,
    390,
    [
      step("sentir", "Las negras ayudan", "La mano se acomoda más natural sobre La y Mi Mayor porque los dedos largos suben a las negras.", "Ergonomía real."),
      step("escuchar", "La = 3♯ · Mi = 4♯", "La suma Sol♯; Mi añade Re♯ como séptimo grado sensible.", "Tonalidades de guitarra y banda."),
      step("comprender", "Cruce limpio 1-2-3 · 1-2-3-4-5", "Pulgar cae siempre en tecla blanca después del dedo 3.", "Cero tensión."),
      step("reto", "La Mayor y Mi Mayor", "Completa ambas escalas en pantalla o en Modo Atril.", "Conquista los sostenidos."),
    ],
    melody("scale", [2, 2, 1, 2, 2, 2, 1], 2, 57, "La Mayor y Mi Mayor", {
      scales: [
        {
          title: "Escala de La Mayor (3♯)",
          subtitle: "Fa♯ · Do♯ · Sol♯ · Digitación 1-2-3-1-2-3-4-5",
          notes: [57, 59, 61, 62, 64, 66, 68, 69],
          fingering: [1, 2, 3, 1, 2, 3, 4, 5],
        },
        {
          title: "Escala de Mi Mayor (4♯)",
          subtitle: "Fa♯ · Do♯ · Sol♯ · Re♯ · Digitación 1-2-3-1-2-3-4-5",
          notes: [64, 66, 68, 69, 71, 73, 75, 76],
          fingering: [1, 2, 3, 1, 2, 3, 4, 5],
        },
      ],
    }),
  ),
  node(
    "armonia",
    13,
    "Progresiones en A y E",
    "A → E → F#m → D y E → B → C#m → A",
    "Tocar con comodidad en La y Mi Mayor te permite acompañar al instante la mayoría de repertorios acústicos, pop y worship en banda.",
    24,
    400,
    [
      step("sentir", "Dos tonalidades hermanas", "A, E y D aparecen en ambas progresiones; solo cambian los grados menores F#m y C#m.", "Repertorio de banda."),
      step("escuchar", "El brillo del cuarto y quinto", "Siente el contraste entre F#m (en La) y B / C#m (en Mi).", "Acordes con sostenidos."),
      step("comprender", "Triángulos con negras", "En E, B y F#m la mano forma un triángulo elegante con el dedo medio arriba.", "Geometría cómoda."),
      step("reto", "8 acordes en A y E", "Arma ambas ruedas completas y escúchalas sonar.", "Dominio de sostenidos."),
    ],
    harmony(
      "progression",
      ["maj", "min"],
      [9, 4],
      8,
      "A → E → F#m → D y E → B → C#m → A",
      [
        { roman: "I (A)", rootPc: 9, quality: "maj", midis: [57, 61, 64] },
        { roman: "V (A)", rootPc: 4, quality: "maj", midis: [64, 68, 71] },
        { roman: "vi (A)", rootPc: 6, quality: "min", midis: [66, 69, 73] },
        { roman: "IV (A)", rootPc: 2, quality: "maj", midis: [62, 66, 69] },
        { roman: "I (E)", rootPc: 4, quality: "maj", midis: [64, 68, 71] },
        { roman: "V (E)", rootPc: 11, quality: "maj", midis: [59, 63, 66] },
        { roman: "vi (E)", rootPc: 1, quality: "min", midis: [61, 64, 68] },
        { roman: "IV (E)", rootPc: 9, quality: "maj", midis: [57, 61, 64] },
      ],
    ),
  ),

  /* ============================================================== NIVEL 14 */
  node(
    "ritmo",
    14,
    "Dinámicas de verso y coro",
    "De negras contenidas a corcheas abiertas (88 BPM)",
    "Saber contener la energía en el verso y abrir el pulso en el coro hace que tu acompañamiento respire como un disco real.",
    24,
    400,
    [
      step("sentir", "Guarda espacio al inicio", "En la primera mitad solo marcas pulsos limpios en tierra; luego abres el flujo.", "Arquitectura dinámica."),
      step("escuchar", "Explosión controlada", "El paso de negras a corcheas en los pulsos 3 y 4 levanta toda la banda.", "Verso → Precoro."),
      step("comprender", "Mismo tempo, más densidad", "Más golpes por compás nunca significa acelerar el reloj.", "88 BPM firmes."),
      step("reto", "4 compases dinámicos", "Controla la transición de menos a más.", "Control escénico."),
    ],
    rhythm(88, "Dinámica verso → coro · 88 BPM", [
      { at: 0, hand: "left" },
      { at: 2, hand: "left" },
      { at: 2.5, hand: "right" },
      { at: 3, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    14,
    "Sistema Nashville · 1-4-5-6m",
    "Traduce grados numéricos a acordes reales en C, G, D y F",
    "En vez de memorizar letras fijas, pensar en números (1, 4, 5, 6m) te deja transportar cualquier canción en segundos si cambia el cantante.",
    26,
    410,
    [
      step("sentir", "Un mapa universal", "1 y 4 y 5 siempre son mayores; el 6m siempre es menor.", "Fórmula 1–4–5–6m."),
      step("escuchar", "La misma canción en otra voz", "Cambiar de C a D sube todo un tono manteniendo intacta la relación numérica.", "Libertad de tonalidad."),
      step("comprender", "Cuenta en tu escala", "Ejemplo en G: 1=G, 4=C, 5=D, 6m=Em.", "Lectura numérica."),
      step("reto", "6 traducciones Nashville", "Identifica al instante el acorde que pide cada número.", "Lenguaje de sesión."),
    ],
    melody("nashville", [0, 5, 7, 9], 6, 60, "Sistema Nashville · 1-4-5-6m"),
  ),
  node(
    "armonia",
    14,
    "Transportar en vivo",
    "1 → 5 → 6m → 4 en Re (D) y en Sol (G)",
    "Aplica ahora el Sistema Nashville sobre el teclado tocando la misma fórmula 1–5–6m–4 primero en D y luego en G.",
    26,
    420,
    [
      step("sentir", "Piensa 1 · 5 · 6m · 4", "No son ocho acordes aislados: es la misma historia en dos alturas distintas.", "Transposición práctica."),
      step("escuchar", "De Re a Sol", "En D: D → A → Bm → G. En G: G → D → Em → C.", "Misma función armónica."),
      step("comprender", "Visualiza los grados", "Ubica el 1 como ancla y siente la caída al 5, subida al 6m y descanso al 4.", "Oído relativo."),
      step("reto", "Transporta en directo", "Toca las dos progresiones seguidas sin dudar.", "Músico versátil."),
    ],
    harmony(
      "progression",
      ["maj", "min"],
      [2, 7],
      8,
      "1→5→6m→4 en D y G",
      [
        {
          roman: "1 (en D)",
          rootPc: 2,
          quality: "maj",
          label: "D · Grado 1 de Re",
          midis: [62, 66, 69],
        },
        {
          roman: "5 (en D)",
          rootPc: 9,
          quality: "maj",
          label: "A · Grado 5 de Re",
          midis: [57, 61, 64],
        },
        {
          roman: "6m (en D)",
          rootPc: 11,
          quality: "min",
          label: "Bm · Grado 6m de Re",
          midis: [59, 62, 66],
        },
        {
          roman: "4 (en D)",
          rootPc: 7,
          quality: "maj",
          label: "G · Grado 4 de Re",
          midis: [55, 59, 62],
        },
        {
          roman: "1 (en G)",
          rootPc: 7,
          quality: "maj",
          label: "G · Grado 1 de Sol",
          midis: [55, 59, 62],
        },
        {
          roman: "5 (en G)",
          rootPc: 2,
          quality: "maj",
          label: "D · Grado 5 de Sol",
          midis: [62, 66, 69],
        },
        {
          roman: "6m (en G)",
          rootPc: 4,
          quality: "min",
          label: "Em · Grado 6m de Sol",
          midis: [64, 67, 71],
        },
        {
          roman: "4 (en G)",
          rootPc: 0,
          quality: "maj",
          label: "C · Grado 4 de Sol",
          midis: [60, 64, 67],
        },
      ],
    ),
  ),

  /* ============================================================== NIVEL 15 */
  node(
    "ritmo",
    15,
    "Cortes y breaks de banda",
    "Silencios abruptos y reentrada en tiempo 1 (92 BPM)",
    "Un corte limpio de toda la banda en el tiempo 2 y reentrada exacta en el 3 y 4 crea tensión dramática antes de un estribillo.",
    24,
    430,
    [
      step("sentir", "El silencio también suena", "Cortar seco en el 2 deja respirar la voz o el redoble.", "Control del silencio."),
      step("escuchar", "Cuenta por dentro", "Durante el hueco de silencio tu reloj interno nunca se detiene.", "92 BPM internos."),
      step("comprender", "Entrada quirúrgica", "Golpe en 1 · silencio total en 2 · remate en 3 y 3-y.", "Groove de concierto."),
      step("reto", "4 compases de breaks", "Respeta cada silencio y clava el regreso al pulso.", "Precisión total."),
    ],
    rhythm(92, "Breaks de banda · 92 BPM", [
      { at: 0, hand: "left" },
      { at: 2, hand: "right" },
      { at: 2.5, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    15,
    "Sacar melodías de oído",
    "Dictado melódico corto de 3 a 4 notas en Do Mayor",
    "Escuchar un motivo breve, cantarlo mentalmente y encontrarlo directo en el teclado es la puerta definitiva para sacar cualquier canción.",
    28,
    450,
    [
      step("sentir", "Primero canta la frase", "Si tu oído retiene la curva (sube, baja, repite), tus dedos la encuentran rápido.", "Oído → Mano."),
      step("escuchar", "Ancla en Do–Mi–Sol", "Todas las frases arrancan dentro de Do Mayor cerca de Do central.", "Referencia tonal."),
      step("comprender", "Sin prisa", "Puedes repetir el motivo cuantas veces necesites o tocarlo en Modo Atril.", "Dictado real."),
      step("reto", "5 melodías de oído", "Reproduce exactamente cada frase de 3 a 4 notas.", "Oído independiente."),
    ],
    melody("motif", [2, 4, 5, 7], 5, 60, "Dictado melódico en Do Mayor"),
  ),
  node(
    "armonia",
    15,
    "Dominantes secundarios",
    "C → E7 → Am → F y C → A7 → Dm → G",
    "Un dominante secundario pide prestado un acorde de 7ª de otra tonalidad (E7 hacia Am, A7 hacia Dm) para empujar con tensión irresistible.",
    28,
    480,
    [
      step("sentir", "Un giro inesperado", "En Do Mayor, Em es menor natural; volverlo E7 introduce Sol♯ apuntando directo a La.", "Tensión direccional."),
      step("escuchar", "E7 → Am y A7 → Dm", "Siente cómo esa séptima extra pide caer en el acorde siguiente.", "Color clásico y soul."),
      step("comprender", "Sensible hacia el destino", "E7 sube a Sol♯ para aterrizar en La (Am); A7 sube a Do♯ para caer en Re (Dm).", "V7 del grado objetivo."),
      step("reto", "Domina ambos giros", "Arma las dos progresiones con dominantes secundarios reales.", "Graduación Módulo 3."),
    ],
    harmony(
      "progression",
      ["maj", "min", "dom7"],
      [0],
      8,
      "C → E7 → Am → F y C → A7 → Dm → G",
      [
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
        {
          roman: "V7/vi",
          rootPc: 4,
          quality: "dom7",
          label: "E7 · Empuja hacia Am",
          midis: [64, 68, 71, 74],
        },
        { roman: "vi", rootPc: 9, quality: "min", midis: [57, 60, 64] },
        { roman: "IV", rootPc: 5, quality: "maj", midis: [53, 57, 60] },
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
        {
          roman: "V7/ii",
          rootPc: 9,
          quality: "dom7",
          label: "A7 · Empuja hacia Dm",
          midis: [57, 61, 64, 67],
        },
        { roman: "ii", rootPc: 2, quality: "min", midis: [62, 65, 69] },
        { roman: "V", rootPc: 7, quality: "maj", midis: [55, 59, 62] },
      ],
    ),
  ),

  /* ============================================================== NIVEL 16 */
  node(
    "ritmo",
    16,
    "Anticipación armónica",
    "Groove moderno entrando en el '4 y' (88 BPM)",
    "Adelantar el cambio medio pulso antes del tiempo 1 ('4 y') da empuje profesional a cualquier balada pop, gospel o neo-soul.",
    24,
    450,
    [
      step("sentir", "Cae antes del 1", "No esperes al tiempo 1 para mover la armonía: empuja desde el último 'y'.", "Empuje en el '4 y'."),
      step("escuchar", "El suspenso del 4 y", "Siente el pulso 1 y 3 en izquierda y el adelanto nítido al cierre del compás.", "88 BPM elásticos."),
      step("comprender", "Menos es más", "Deja aire en el 2 y el 4 para que esa anticipación destaque limpia.", "Groove de sesión."),
      step("reto", "4 compases anticipados", "Clava cada entrada en el '4 y' sin correr el compás siguiente.", "Control pro."),
    ],
    rhythm(88, "Anticipación armónica · 88 BPM", [
      { at: 0, hand: "left" },
      { at: 1, hand: "right" },
      { at: 2, hand: "left" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    16,
    "Fraseo sobre Pentatónica",
    "Dictado y respuesta de 4 notas en Do Pentatónica",
    "Escuchar frases de cuatro notas dentro de Do Pentatónica (C–D–E–G–A) y devolverlas al vuelo entrena el oído melódico de improvisación.",
    26,
    460,
    [
      step("sentir", "Canta el motivo primero", "Retén las cuatro alturas como una mini melodía cantada.", "Do · Re · Mi · Sol · La."),
      step("escuchar", "Saltos limpios de 3ª y 4ª", "La pentatónica evita semitonos: presta atención a los saltos entre Mi–Sol y La–Do.", "Fraseo moderno."),
      step("comprender", "Modo Atril o tacto", "Activa Modo Atril para responder directo en tu teclado real.", "Oído en vivo."),
      step("reto", "5 frases pentatónicas", "Reproduce cada motivo de 4 notas con precisión.", "Improvisación guiada."),
    ],
    melody("motif", [2, 3, 5, 7], 5, 60, "Fraseo Pentatónica Do", {
      motifs: [
        [60, 64, 67, 69],
        [69, 67, 64, 62],
        [64, 67, 69, 64],
        [62, 64, 67, 60],
        [67, 69, 67, 64],
      ],
    }),
  ),
  node(
    "armonia",
    16,
    "Voicings abiertos",
    "Cmaj7 → Fmaj7 → Am7 → Cadd9",
    "Combinar séptimas mayores, menores y novenas añadidas transforma una vuelta sencilla en un arreglo cálido de estudio.",
    26,
    480,
    [
      step("sentir", "Respira la 7ª mayor", "Cmaj7 y Fmaj7 brillan dulces sin tensión dura.", "Color cálido."),
      step("escuchar", "El abrazo de Am7 y Cadd9", "De Am7 hacia Cadd9 apenas mueves un dedo para cerrar con luz.", "Voicings de estudio."),
      step("comprender", "Cuatro voces equilibradas", "Construye las cuatro teclas de cada acorde sin omitir la 7ª ni la 9ª.", "0·4·7·11 y 0·2·4·7."),
      step("reto", "Toca los 4 voicings", "Completa la secuencia en pantalla o Modo Atril.", "Textura pro."),
    ],
    harmony(
      "progression",
      ["maj7", "m7", "add9"],
      [0],
      4,
      "Cmaj7 → Fmaj7 → Am7 → Cadd9",
      [
        {
          roman: "Imaj7",
          rootPc: 0,
          quality: "maj7",
          label: "Cmaj7 (Do–Mi–Sol–Si)",
          midis: [60, 64, 67, 71],
        },
        {
          roman: "IVmaj7",
          rootPc: 5,
          quality: "maj7",
          label: "Fmaj7 (Fa–La–Do–Mi)",
          midis: [65, 69, 72, 76],
        },
        {
          roman: "vim7",
          rootPc: 9,
          quality: "m7",
          label: "Am7 (La–Do–Mi–Sol)",
          midis: [57, 60, 64, 67],
        },
        {
          roman: "Iadd9",
          rootPc: 0,
          quality: "add9",
          label: "Cadd9 (Do–Re–Mi–Sol)",
          midis: [60, 62, 64, 67],
        },
      ],
    ),
  ),

  /* ============================================================== NIVEL 17 */
  node(
    "ritmo",
    17,
    "Groove R&B / Neo-Soul",
    "Pulso relajado a 82 BPM con acentos sincopados suaves",
    "El Neo-Soul respira ligeramente detrás del pulso con síncopas finas en semicorchea que le dan ese balanceo sedoso al teclado.",
    26,
    480,
    [
      step("sentir", "Relaja los hombros", "A 82 BPM hay mucho espacio entre tiempos; disfruta cada hueco.", "Pocket relajado."),
      step("escuchar", "Doble chispa en el 2", "La derecha responde en '2 y' y '2 e' con suavidad.", "Sabor R&B."),
      step("comprender", "Ancla grave en 1 y 4", "Los graves marcan tierra mientras arriba flotan los acentos.", "Groove de banda."),
      step("reto", "4 compases Neo-Soul", "Sostén el balanceo sin precipitar las semicorcheas.", "Timing de estudio."),
    ],
    rhythm(82, "Groove Neo-Soul · 82 BPM", [
      { at: 0, hand: "left" },
      { at: 1.5, hand: "right" },
      { at: 2.25, hand: "right" },
      { at: 3, hand: "left" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    17,
    "Escalas de Sib y Mib Mayor",
    "Bb (2-1-2-3-1-2-3-4) y Eb (3-1-2-3-4-1-2-3)",
    "Empezando en tecla negra, jamás colocas el pulgar en la tecla negra de inicio: la digitación estándar arranca con dedo 2 en Sib y dedo 3 en Mib.",
    28,
    500,
    [
      step("sentir", "Pulgar en blancas, dedos largos en negras", "Esta regla de oro evita torcer la muñeca al empezar en bemoles.", "Cero giros forzados."),
      step("escuchar", "Sib (2♭) y Mib (3♭)", "Sib Mayor usa Sib y Mib; Mib Mayor añade Lab.", "Sonoridad de vientos y soul."),
      step("comprender", "Digitaciones estándar", "Bb: 2-1-2-3-1-2-3-4 · Eb: 3-1-2-3-4-1-2-3.", "Técnica clásica pro."),
      step("reto", "Domina Bb y Eb", "Ejecuta ambas escalas en pantalla o en Modo Atril.", "Control de bemoles."),
    ],
    melody("scale", [2, 2, 1, 2, 2, 2, 1], 2, 58, "Escalas de Sib y Mib Mayor", {
      scales: [
        {
          title: "Escala de Sib Mayor (2♭: Sib, Mib)",
          subtitle: "Digitación estándar: 2-1-2-3-1-2-3-4",
          notes: [58, 60, 62, 63, 65, 67, 69, 70],
          fingering: [2, 1, 2, 3, 1, 2, 3, 4],
        },
        {
          title: "Escala de Mib Mayor (3♭: Sib, Mib, Lab)",
          subtitle: "Digitación estándar: 3-1-2-3-4-1-2-3",
          notes: [63, 65, 67, 68, 70, 72, 74, 75],
          fingering: [3, 1, 2, 3, 4, 1, 2, 3],
        },
      ],
    }),
  ),
  node(
    "armonia",
    17,
    "Progresión ii–V–I con séptimas",
    "Dm7 → G7 → Cmaj7 y Cm7 → F7 → Bbmaj7 (4 voces)",
    "La cadencia ii–V–I es la columna vertebral del jazz, gospel y neo-soul: tensión suave que cae exactamente a casa.",
    28,
    520,
    [
      step("sentir", "La caída más famosa", "ii menor 7 prepara, V7 pide resolver y Imaj7 descansa con brillo.", "ii7 → V7 → Imaj7."),
      step("escuchar", "En Do y en Sib", "Primero la escuchas en teclas blancas (C) y luego la transportas un tono abajo (Bb).", "Mismo molde, distinto color."),
      step("comprender", "Cuatro voces reales", "Cada acorde lleva su tónica, 3ª, 5ª y 7ª completas.", "Voces completas."),
      step("reto", "Ambos ii–V–I seguidos", "Arma los 6 acordes de cuatro voces.", "Lenguaje armónico pro."),
    ],
    harmony(
      "progression",
      ["m7", "dom7", "maj7"],
      [2, 0],
      6,
      "Dm7 → G7 → Cmaj7 y Cm7 → F7 → Bbmaj7",
      [
        {
          roman: "ii7 (C)",
          rootPc: 2,
          quality: "m7",
          label: "Dm7 (Re–Fa–La–Do)",
          midis: [62, 65, 69, 72],
        },
        {
          roman: "V7 (C)",
          rootPc: 7,
          quality: "dom7",
          label: "G7 (Sol–Si–Re–Fa)",
          midis: [55, 59, 62, 65],
        },
        {
          roman: "Imaj7 (C)",
          rootPc: 0,
          quality: "maj7",
          label: "Cmaj7 (Do–Mi–Sol–Si)",
          midis: [60, 64, 67, 71],
        },
        {
          roman: "ii7 (Bb)",
          rootPc: 0,
          quality: "m7",
          label: "Cm7 (Do–Mib–Sol–Sib)",
          midis: [60, 63, 67, 70],
        },
        {
          roman: "V7 (Bb)",
          rootPc: 5,
          quality: "dom7",
          label: "F7 (Fa–La–Do–Mib)",
          midis: [65, 69, 72, 75],
        },
        {
          roman: "Imaj7 (Bb)",
          rootPc: 10,
          quality: "maj7",
          label: "Bbmaj7 (Sib–Re–Fa–La)",
          midis: [58, 62, 65, 69],
        },
      ],
    ),
  ),

  /* ============================================================== NIVEL 18 */
  node(
    "ritmo",
    18,
    "Acompañamiento solista",
    "Patrón continuo articulado a 86 BPM",
    "Cuando tocas piano solo sin bajista ni batería, alternar tierra firme y subdivisiones de corchea llena todo el espectro rítmico.",
    26,
    520,
    [
      step("sentir", "Tú eres la banda", "El tiempo 1 y 3 sostienen el bajo mientras las corcheas mantienen vivo el movimiento.", "Piano solista."),
      step("escuchar", "Articulación pareja", "Cada corchea suena clara y ligada sin atropellarse.", "86 BPM fluidos."),
      step("comprender", "Control de densidad", "Siete golpes repartidos para cubrir casi todo el compás sin tensión.", "Fluidez total."),
      step("reto", "4 compases solistas", "Mantén el flujo continuo de principio a fin.", "Sostén solista."),
    ],
    rhythm(86, "Acompañamiento solista · 86 BPM", [
      { at: 0, hand: "left" },
      { at: 0.5, hand: "right" },
      { at: 1, hand: "right" },
      { at: 2, hand: "left" },
      { at: 2.5, hand: "right" },
      { at: 3, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    18,
    "Escala de Blues",
    "Blues de Do y Blues de La destacando la blue note",
    "Sumar una sola nota de paso cromática (#4 / b5, la famosa blue note) a la pentatónica menor crea al instante el carácter del blues, rock y gospel.",
    28,
    540,
    [
      step("sentir", "El roce expresivo", "La blue note (Fa♯ en Do · Re♯ en La) nunca descansa sola: desliza hacia el grado vecino.", "Tensión con sabor."),
      step("escuchar", "C–Eb–F–F♯–G–Bb–C", "Nota cómo el paso cromático Eb→F→F♯→G canta por sí solo.", "La escala más expresiva."),
      step("comprender", "Dos tonos clave", "Practica Blues de Do y Blues de La con digitación fluida.", "1-2-3-4-1-2-3."),
      step("reto", "Toca ambas escalas Blues", "Supéralas en pantalla o directo en Modo Atril.", "Solo blues real."),
    ],
    melody("scale", [3, 2, 1, 1, 3, 2], 2, 60, "Escala de Blues (Do y La)", {
      scales: [
        {
          title: "Escala de Blues de Do",
          subtitle: "Do · Mib · Fa · Fa♯ (blue note) · Sol · Sib · Do",
          notes: [60, 63, 65, 66, 67, 70, 72],
          fingering: [1, 2, 3, 4, 1, 2, 3],
        },
        {
          title: "Escala de Blues de La",
          subtitle: "La · Do · Re · Re♯ (blue note) · Mi · Sol · La",
          notes: [57, 60, 62, 63, 64, 67, 69],
          fingering: [1, 2, 3, 4, 1, 2, 3],
        },
      ],
    }),
  ),
  node(
    "armonia",
    18,
    "Acordes de paso disminuidos · dim7",
    "C → C♯dim7 → Dm7 → G7 → C",
    "El acorde disminuido séptima (0 · 3 · 6 · 9) actúa como puente cromático que conecta dos acordes vecinos con elegancia clásica y gospel.",
    28,
    560,
    [
      step("sentir", "Escalón cromático", "El bajo sube medio tono: Do → Do♯ → Re creando un magnetismo irresistible.", "C → C♯dim7 → Dm7."),
      step("escuchar", "Tensión simétrica", "Cada nota del dim7 está a 3 semitonos de distancia: pura electricidad armónica.", "0 · 3 · 6 · 9."),
      step("comprender", "C♯dim7 pide Dm7", "Do♯ · Mi · Sol · Sib resuelve hacia Re menor 7 casi por gravedad.", "Acorde de paso."),
      step("reto", "Enlaza la línea cromática", "Toca los 5 acordes escuchando la resolución hacia C.", "Color gospel/jazz."),
    ],
    harmony(
      "progression",
      ["maj", "dim7", "m7", "dom7"],
      [0],
      5,
      "C → C♯dim7 → Dm7 → G7 → C",
      [
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
        {
          roman: "♯Idim7",
          rootPc: 1,
          quality: "dim7",
          label: "C♯dim7 (Do♯–Mi–Sol–Sib)",
          midis: [61, 64, 67, 70],
        },
        {
          roman: "ii7",
          rootPc: 2,
          quality: "m7",
          label: "Dm7 (Re–Fa–La–Do)",
          midis: [62, 65, 69, 72],
        },
        {
          roman: "V7",
          rootPc: 7,
          quality: "dom7",
          label: "G7 (Sol–Si–Re–Fa)",
          midis: [55, 59, 62, 65],
        },
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
      ],
    ),
  ),

  /* ============================================================== NIVEL 19 */
  node(
    "ritmo",
    19,
    "Precisión de estudio",
    "Síncopa exigente con silencios largos a 94 BPM",
    "A 94 BPM con silencios largos entre golpes, tu reloj interno debe sostener cada subdivisión en silencio absoluto.",
    26,
    560,
    [
      step("sentir", "Subdivide en silencio", "Aunque el compás calle en el tiempo 2, tu cabeza sigue contando '1-e-y-a 2-e-y-a'.", "Reloj interno pro."),
      step("escuchar", "El remate en '4 a'", "El último toque justo antes del 1 siguiente define la precisión profesional.", "94 BPM quirúrgicos."),
      step("comprender", "Cero golpes extra", "Resiste la tentación de llenar el silencio.", "Disciplina de estudio."),
      step("reto", "4 compases exactos", "Clava cada entrada tras los silencios.", "Precisión de grabación."),
    ],
    rhythm(94, "Precisión de estudio · 94 BPM", [
      { at: 0, hand: "left" },
      { at: 1.5, hand: "right" },
      { at: 3, hand: "right" },
      { at: 3.75, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    19,
    "Oído de progresiones",
    "Reconoce I–V–vi–IV, ii–V–I, vi–IV–I–V y IV–iv–I",
    "Escuchar cuatro acordes seguidos e identificar al vuelo qué progresión es te permite sacar canciones completas sin partitura.",
    28,
    580,
    [
      step("sentir", "Escucha el bajo", "La línea del grave delata enseguida si la canción parte en I, en vi o en ii.", "Sigue el bajo."),
      step("escuchar", "Cuatro huellas únicas", "ii–V–I cae en reposo; IV–iv–I tiene ese giro melancólico menor al final.", "Firma emocional."),
      step("comprender", "Repite las veces que quieras", "Escucha la secuencia completa de piano antes de responder.", "Oído macro."),
      step("reto", "6 progresiones de oído", "Identifica correctamente cada vuelta armónica.", "Oído de productor."),
    ],
    melody("progression_ear", [0, 2, 5, 9], 6, 60, "Oído de progresiones"),
  ),
  node(
    "armonia",
    19,
    "Intercambio modal · IVm prestado",
    "C → F → Fm → C y C → Am → Fm → C",
    "Tomar prestado el cuarto grado menor (Fm en lugar de F) de la escala menor paralela produce ese giro nostálgico de cine y baladas inolvidables.",
    28,
    600,
    [
      step("sentir", "Sol y sombra en un semitono", "En F tocas La; al bajar solo esa nota a Lab nace Fm y cambia toda la luz.", "La → Lab."),
      step("escuchar", "F → Fm → C", "Siente cómo Lab pide bajar medio tono hacia Sol dentro de C.", "Atracción cromática."),
      step("comprender", "Intercambio modal", "Do Mayor pide prestado Fm de Do menor por pura expresividad.", "IV → iv → I."),
      step("reto", "Dos vueltas con Fm", "Toca ambas progresiones y escucha el regreso emotivo a C.", "Recurso cinematográfico."),
    ],
    harmony(
      "progression",
      ["maj", "min"],
      [0],
      8,
      "C → F → Fm → C y C → Am → Fm → C",
      [
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
        { roman: "IV", rootPc: 5, quality: "maj", midis: [65, 69, 72] },
        {
          roman: "iv (prestado)",
          rootPc: 5,
          quality: "min",
          label: "Fm (Fa–Lab–Do)",
          midis: [65, 68, 72],
        },
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
        { roman: "vi", rootPc: 9, quality: "min", midis: [57, 60, 64] },
        {
          roman: "iv (prestado)",
          rootPc: 5,
          quality: "min",
          label: "Fm (Fa–Lab–Do)",
          midis: [65, 68, 72],
        },
        { roman: "I", rootPc: 0, quality: "maj", midis: [60, 64, 67] },
      ],
    ),
  ),

  /* ============================================================== NIVEL 20 */
  node(
    "ritmo",
    20,
    "Dominio de concierto",
    "Groove final con corcheas, síncopas y cortes (96 BPM)",
    "Tu prueba rítmica final reúne subdivisión continua, contratiempo en '1 y' y empuje limpio en banda a 96 BPM.",
    28,
    600,
    [
      step("sentir", "Energía de escenario", "Pulso firme y articulado desde el primer golpe.", "96 BPM de concierto."),
      step("escuchar", "Groove completo", "Izquierda ancla 1 y 3; derecha dibuja corcheas y cortes nítidos.", "Batería interna."),
      step("comprender", "Confianza física", "Muñeca suelta, dedos listos y respiración tranquila.", "Cero rigidez."),
      step("reto", "4 compases de graduación", "Completa la última prueba rítmica del pensum.", "Maestro del pulso."),
    ],
    rhythm(96, "Dominio de concierto · 96 BPM", [
      { at: 0, hand: "left" },
      { at: 0.5, hand: "right" },
      { at: 1.5, hand: "right" },
      { at: 2, hand: "left" },
      { at: 3, hand: "right" },
      { at: 3.5, hand: "right" },
    ]),
  ),
  node(
    "melodia",
    20,
    "Pregunta y respuesta · Solo",
    "Motivos encadenados Pentatónica + Blues en Do",
    "Combinar frases de pregunta (que terminan en tensión sobre la blue note o 5ª) con respuestas que aterrizan en Do construye un solo musical real.",
    30,
    640,
    [
      step("sentir", "Diálogo musical", "Cada motivo plantea una pregunta melódica y el siguiente la contesta.", "Fraseo con intención."),
      step("escuchar", "Blues y Pentatónica juntos", "Alterna la dulzura pentatónica con el mordisco de Mib y Fa♯.", "Vocabulario completo."),
      step("comprender", "Modo Atril en vivo", "Ideal para responder directo en tu teclado real con la fluidez final.", "Nivel escenario pro."),
      step("reto", "5 frases encadenadas", "Ejecuta cada motivo de pregunta y respuesta con limpieza.", "Graduación melódica."),
    ],
    melody("motif", [2, 3, 5, 6, 7], 5, 60, "Solo Pregunta y Respuesta", {
      motifs: [
        [60, 63, 65, 66],
        [67, 65, 63, 60],
        [60, 64, 67, 69],
        [70, 67, 65, 63],
        [66, 65, 63, 60],
      ],
    }),
  ),
  node(
    "armonia",
    20,
    "Rearmonización Pro",
    "Cmaj7 → G/B → Am7 → Fm → Cmaj7",
    "El arreglo de cierre une cuatro técnicas maestras en cinco compases: séptimas cálidas, slash chord con bajo descendente e intercambio modal.",
    30,
    700,
    [
      step("sentir", "La línea del bajo", "Escucha el viaje grave: Do → Si → La → Fa → Do.", "Arquitectura completa."),
      step("escuchar", "El giro de Fm hacia Cmaj7", "Fm añade el suspiro final antes de iluminarse en Cmaj7.", "Cierre inolvidable."),
      step("comprender", "Todo lo aprendido junto", "Voicings de 4 voces, bajo invertido y acorde prestado en un solo arreglo.", "Arreglo profesional."),
      step("reto", "Toca la rearmonización final", "Sella los 5 acordes del Nivel 20 para abrir el Examen Final.", "Graduación armónica."),
    ],
    harmony(
      "progression",
      ["maj7", "maj", "m7", "min"],
      [0],
      5,
      "Cmaj7 → G/B → Am7 → Fm → Cmaj7",
      [
        {
          roman: "Imaj7",
          rootPc: 0,
          quality: "maj7",
          bassPc: 0,
          label: "Cmaj7 (Do–Mi–Sol–Si)",
          midis: [60, 64, 67, 71],
        },
        {
          roman: "V/7",
          rootPc: 7,
          quality: "maj",
          bassPc: 11,
          label: "G/B (Bajo en Si)",
          midis: [59, 62, 67],
        },
        {
          roman: "vim7",
          rootPc: 9,
          quality: "m7",
          bassPc: 9,
          label: "Am7 (La–Do–Mi–Sol)",
          midis: [57, 60, 64, 67],
        },
        {
          roman: "iv",
          rootPc: 5,
          quality: "min",
          bassPc: 5,
          label: "Fm (Intercambio modal)",
          midis: [53, 56, 60],
        },
        {
          roman: "Imaj7",
          rootPc: 0,
          quality: "maj7",
          bassPc: 0,
          label: "Cmaj7 (Cierre de estudio)",
          midis: [60, 64, 67, 71],
        },
      ],
    ),
  ),
];

export const CURRICULUM_LEVEL_COUNT = CURRICULUM_TIERS.length;

export const CURRICULUM_BY_ID = new Map(
  CURRICULUM_NODES.map((entry) => [entry.id, entry]),
);

export function getCurriculumNode(nodeId: string): CurriculumNode | null {
  return CURRICULUM_BY_ID.get(nodeId) ?? null;
}

/**
 * Extensible module consolidation exams placed after every 5 levels
 * (N5, N10, N15, N20). Stored separately from `CURRICULUM_NODES` so the 15
 * core `cur-*` lesson IDs and `unlockedLevel` math remain untouched.
 */
export type ModuleExam = {
  id: string;
  moduleNumber: number;
  afterLevel: number;
  title: string;
  subtitle: string;
  passThreshold: number;
  xp: number;
  branch: BranchId;
};

export const MODULE_EXAMS: ModuleExam[] = [
  {
    id: "exam-mod-1",
    moduleNumber: 1,
    afterLevel: 5,
    title: "Examen Módulo 1 · Fundamentos",
    subtitle: "Oído, lectura, armonía, pulso y prueba real en teclado",
    passThreshold: 80,
    xp: 400,
    branch: "armonia",
  },
  {
    id: "exam-mod-2",
    moduleNumber: 2,
    afterLevel: 10,
    title: "Examen Módulo 2 · Teclado y Escalas",
    subtitle: "Doble clave, tonalidades reales, pulso e instrumento en vivo",
    passThreshold: 80,
    xp: 550,
    branch: "armonia",
  },
  {
    id: "exam-mod-3",
    moduleNumber: 3,
    afterLevel: 15,
    title: "Examen Módulo 3 · Músico de Banda",
    subtitle: "Compás 6/8, Nashville, slash chords y progresión en vivo",
    passThreshold: 80,
    xp: 700,
    branch: "armonia",
  },
  {
    id: "exam-mod-4",
    moduleNumber: 4,
    afterLevel: 20,
    title: "Examen Final · Graduación Leo Academy",
    subtitle: "Voicings pro, bemoles, blues, intercambio modal y prueba final",
    passThreshold: 80,
    xp: 1000,
    branch: "armonia",
  },
];

export const MODULE_EXAMS_BY_ID = new Map(
  MODULE_EXAMS.map((exam) => [exam.id, exam] as const),
);

export function getModuleExam(examId: string): ModuleExam | null {
  return MODULE_EXAMS_BY_ID.get(examId) ?? null;
}

export function moduleExamAfterLevel(level: number): ModuleExam | null {
  return MODULE_EXAMS.find((exam) => exam.afterLevel === level) ?? null;
}

export function isModuleExamId(nodeId: string) {
  return MODULE_EXAMS_BY_ID.has(nodeId);
}

/** Shared lookup for curriculum nodes and module exams during sync/persistence. */
export function getCurriculumOrExamMeta(nodeId: string): {
  id: string;
  branch: BranchId;
  level: number;
  title: string;
  xp: number;
  isExam: boolean;
} | null {
  const node = CURRICULUM_BY_ID.get(nodeId);
  if (node) {
    return {
      id: node.id,
      branch: node.branch,
      level: node.level,
      title: node.title,
      xp: node.xp,
      isExam: false,
    };
  }
  const exam = MODULE_EXAMS_BY_ID.get(nodeId);
  if (exam) {
    return {
      id: exam.id,
      branch: exam.branch,
      level: exam.afterLevel,
      title: exam.title,
      xp: exam.xp,
      isExam: true,
    };
  }
  return null;
}

export function nodesForLevel(level: number) {
  return BRANCH_ORDER.map(
    (branch) =>
      CURRICULUM_NODES.find(
        (entry) => entry.branch === branch && entry.level === level,
      )!,
  );
}

export function tierFor(level: number) {
  return (
    CURRICULUM_TIERS.find((tier) => tier.level === level) ??
    CURRICULUM_TIERS[0]
  );
}

export function starsForAccuracy(accuracy: number): 1 | 2 | 3 {
  if (accuracy >= 90) return 3;
  if (accuracy >= 70) return 2;
  return 1;
}

const INTERVAL_ANSWER_LABELS: Record<number, string> = {
  0: "Unísono",
  1: "2ª menor",
  2: "2ª mayor",
  3: "3ª menor",
  4: "3ª mayor",
  5: "4ª justa",
  6: "Tritono",
  7: "5ª justa",
  8: "6ª menor",
  9: "6ª mayor",
  10: "7ª menor",
  11: "7ª mayor",
  12: "Octava",
};

export function intervalAnswerLabel(semitones: number): string {
  const abs = Math.abs(semitones);
  return INTERVAL_ANSWER_LABELS[abs] ?? `${abs} semitonos`;
}

export function xpForNode(node: CurriculumNode, stars = 3) {
  return node.xp + Math.max(0, stars - 1) * 25;
}

export function unlockedLevel(completedNodeIds: Set<string> | string[]) {
  const completed =
    completedNodeIds instanceof Set
      ? completedNodeIds
      : new Set(completedNodeIds);

  let level = 1;
  for (let candidate = 2; candidate <= CURRICULUM_LEVEL_COUNT; candidate += 1) {
    const previous = nodesForLevel(candidate - 1);
    if (!previous.every((entry) => completed.has(entry.id))) break;
    const requiredExam = moduleExamAfterLevel(candidate - 1);
    if (requiredExam && !completed.has(requiredExam.id)) break;
    level = candidate;
  }
  return level;
}

export function branchProgress(
  branch: BranchId,
  completedNodeIds: Set<string> | string[],
) {
  const completed =
    completedNodeIds instanceof Set
      ? completedNodeIds
      : new Set(completedNodeIds);
  const nodes = CURRICULUM_NODES.filter((entry) => entry.branch === branch);
  return {
    done: nodes.filter((entry) => completed.has(entry.id)).length,
    total: nodes.length,
  };
}
