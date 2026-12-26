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
export type ChordQuality = "maj" | "min" | "dim" | "sus4" | "maj7" | "m7" | "dom7";
export type Hand = "left" | "right";

export type RhythmHit = { at: number; hand: Hand };

export type RhythmDrill = {
  kind: "rhythm";
  bpm: number;
  bars: number;
  hits: RhythmHit[];
  label: string;
};

export type MelodyDrill = {
  kind: "melody";
  mode: "direction" | "scale" | "interval" | "read";
  intervals: number[];
  rounds: number;
  baseMidi: number;
  label: string;
};

export type HarmonyDrill = {
  kind: "harmony";
  mode: "build" | "color" | "progression" | "inversion";
  qualities: ChordQuality[];
  roots: number[];
  rounds: number;
  progression?: Array<{ roman: string; rootPc: number; quality: ChordQuality }>;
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
  sus4: {
    label: "Sus4",
    short: "sus4",
    intervals: [0, 5, 7],
    emotion: "suspendido",
    formula: "0 · 5 · 7",
    glyph: "◌",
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

const rhythm = (bpm: number, label: string, hits: RhythmHit[], bars = 4): RhythmDrill => ({
  kind: "rhythm",
  bpm,
  bars,
  hits,
  label,
});

const melody = (
  mode: MelodyDrill["mode"],
  intervals: number[],
  rounds: number,
  baseMidi: number,
  label: string,
): MelodyDrill => ({ kind: "melody", mode, intervals, rounds, baseMidi, label });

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
    if (previous.every((entry) => completed.has(entry.id))) level = candidate;
    else break;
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
