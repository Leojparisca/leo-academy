"use client";

import { motion } from "framer-motion";
import {
  Award,
  Check,
  Hand,
  Mic,
  Piano,
  Play,
  RotateCcw,
  Sparkles,
  Usb,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LessonKeyboard } from "@/components/curriculum/lesson-keyboard";
import { StaffNoteSvg } from "@/components/curriculum/staff-note-svg";
import { Stars } from "@/components/games/game-ui";
import { useAcademy } from "@/components/providers/academy-provider";
import {
  CHORD_QUALITIES,
  starsForAccuracy,
  type ChordQuality,
  type ModuleExam,
} from "@/data/curriculum";
import { LETTERS, SOLFEGE, midiToPc } from "@/lib/harmony";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { useLiveKeyboardListener } from "@/lib/use-live-keyboard-listener";
import {
  rhythmCompensation,
  useRhythmCalibration,
} from "@/lib/use-rhythm-calibration";
import { cn } from "@/lib/utils";

type ExamPhase = "intro" | "ear" | "harmony" | "rhythm" | "keyboard" | "result";

type EarQuestion =
  | {
      kind: "color";
      prompt: string;
      rootMidi: number;
      quality: "maj" | "min";
      answer: string;
      options: Array<{ id: string; label: string }>;
    }
  | {
      kind: "interval";
      prompt: string;
      rootMidi: number;
      semitones: number;
      answer: string;
      options: Array<{ id: string; label: string }>;
    }
  | {
      kind: "staff";
      prompt: string;
      clef: "treble" | "bass";
      targetMidi: number;
      answer: string;
      options: Array<{ id: string; label: string }>;
    }
  | {
      kind: "key-sig";
      prompt: string;
      playScale?: number[];
      answer: string;
      options: Array<{ id: string; label: string }>;
    }
  | {
      kind: "meter";
      prompt: string;
      beatsPerBar: 4 | 6;
      bpm: number;
      answer: string;
      options: Array<{ id: string; label: string }>;
    }
  | {
      kind: "prog";
      prompt: string;
      chords: number[][];
      answer: string;
      options: Array<{ id: string; label: string }>;
    };

type ChordSpec = {
  symbol: string;
  label: string;
  rootPc: number;
  bassPc?: number;
  quality: ChordQuality;
  pcs: number[];
};

type RhythmSpec = {
  bpm: number;
  beatsPerBar: 3 | 4 | 6;
  bars: [number[], number[]];
  title: string;
  subtitle: string;
};

type ExamBlueprint = {
  earSummary: string;
  harmonySummary: string;
  rhythmSummary: string;
  keyboardSummary: string;
  harmonyRange: [number, number];
  keyboardRange: [number, number];
  buildEar: () => EarQuestion[];
  buildHarmony: () => ChordSpec[];
  buildRhythm: () => RhythmSpec;
  progression: ChordSpec[];
};

const NOTE_OPTIONS = [
  { id: "Do", label: "Do" },
  { id: "Re", label: "Re" },
  { id: "Mi", label: "Mi" },
  { id: "Fa", label: "Fa" },
  { id: "Sol", label: "Sol" },
  { id: "La", label: "La" },
  { id: "Si", label: "Si" },
];

const TREBLE_BANK = [
  { midi: 60, name: "Do" },
  { midi: 62, name: "Re" },
  { midi: 64, name: "Mi" },
  { midi: 65, name: "Fa" },
  { midi: 67, name: "Sol" },
  { midi: 69, name: "La" },
  { midi: 71, name: "Si" },
];

const BASS_BANK = [
  { midi: 48, name: "Do" },
  { midi: 50, name: "Re" },
  { midi: 52, name: "Mi" },
  { midi: 53, name: "Fa" },
  { midi: 55, name: "Sol" },
  { midi: 57, name: "La" },
  { midi: 59, name: "Si" },
];

function chordSpec(
  rootPc: number,
  quality: ChordQuality,
  label: string,
  bassPc?: number,
): ChordSpec {
  const def = CHORD_QUALITIES[quality];
  const baseSymbol = `${LETTERS[rootPc]}${def.short}`;
  return {
    symbol:
      bassPc !== undefined && bassPc !== rootPc
        ? `${baseSymbol}/${LETTERS[bassPc]}`
        : baseSymbol,
    label,
    rootPc,
    bassPc,
    quality,
    pcs: def.intervals.map((step) => (rootPc + step) % 12),
  };
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const BLUEPRINT_MOD_1: ExamBlueprint = {
  earSummary: "Oído y Lectura en Clave de Sol (4 preguntas)",
  harmonySummary: "Construcción de acordes sin ayudas (3 acordes)",
  rhythmSummary: "Control de pulso limpio (2 compases en 4/4)",
  keyboardSummary: "Progresión C → G → Am → F en tu teclado real",
  harmonyRange: [60, 76],
  keyboardRange: [60, 76],
  buildEar: () => {
    const colorRoot = [60, 62, 65, 67, 69][Math.floor(Math.random() * 5)];
    const colorQuality: "maj" | "min" = Math.random() < 0.5 ? "maj" : "min";
    const colorQ: EarQuestion = {
      kind: "color",
      prompt: "Escucha el acorde. ¿Suena mayor o menor?",
      rootMidi: colorRoot,
      quality: colorQuality,
      answer: colorQuality,
      options: [
        { id: "maj", label: "Mayor" },
        { id: "min", label: "Menor" },
      ],
    };

    const intervalPool = [
      { semitones: 2, label: "2ª mayor" },
      { semitones: 4, label: "3ª mayor" },
      { semitones: 7, label: "5ª justa" },
      { semitones: 12, label: "Octava" },
    ];
    const pickInterval = (offset: number): EarQuestion => {
      const chosen = intervalPool[(Math.floor(Math.random() * 4) + offset) % 4];
      const rootMidi = [60, 62, 64, 65][Math.floor(Math.random() * 4)];
      return {
        kind: "interval",
        prompt: "Escucha las dos notas. ¿Qué intervalo escuchas?",
        rootMidi,
        semitones: chosen.semitones,
        answer: String(chosen.semitones),
        options: intervalPool.map((item) => ({
          id: String(item.semitones),
          label: item.label,
        })),
      };
    };

    const picks = shuffle(TREBLE_BANK);
    const staffQ: EarQuestion = {
      kind: "staff",
      prompt: "Lee la nota en Clave de Sol (sin pistas).",
      clef: "treble",
      targetMidi: picks[0].midi,
      answer: picks[0].name,
      options: NOTE_OPTIONS,
    };
    const extra: EarQuestion =
      Math.random() < 0.5
        ? pickInterval(2)
        : {
            kind: "staff",
            prompt: "Lee esta nota en Clave de Sol.",
            clef: "treble",
            targetMidi: picks[1].midi,
            answer: picks[1].name,
            options: NOTE_OPTIONS,
          };

    return shuffle([colorQ, pickInterval(0), staffQ, extra]);
  },
  buildHarmony: () =>
    shuffle([
      chordSpec(0, "maj", "Do mayor"),
      chordSpec(7, "maj", "Sol mayor"),
      chordSpec(9, "min", "La menor"),
      chordSpec(5, "maj", "Fa mayor"),
      chordSpec(0, "min", "Do menor"),
    ]).slice(0, 3),
  buildRhythm: () => ({
    bpm: 84,
    beatsPerBar: 4,
    bars: [
      [0, 1, 2, 3],
      [0, 1, 2, 2.5, 3],
    ],
    title: "Mantén 2 compases limpios",
    subtitle: "Compás 1 en negras (1–2–3–4) · Compás 2 con síncopa suave en el 2 y.",
  }),
  progression: [
    chordSpec(0, "maj", "Do mayor"),
    chordSpec(7, "maj", "Sol mayor"),
    chordSpec(9, "min", "La menor"),
    chordSpec(5, "maj", "Fa mayor"),
  ],
};

const BLUEPRINT_MOD_2: ExamBlueprint = {
  earSummary: "Doble clave (Sol y Fa) + alteraciones reales (4 preguntas)",
  harmonySummary: "Construcción de acordes del Módulo 2 sin ayudas (3 acordes)",
  rhythmSummary: "Control de pulso en 3/4 Vals o 4/4 Pop (2 compases)",
  keyboardSummary: "Progresión G → D → Em → C en tu teclado real",
  harmonyRange: [57, 74],
  keyboardRange: [55, 72],
  buildEar: () => {
    const bassPicks = shuffle(BASS_BANK);
    const treblePicks = shuffle(TREBLE_BANK);

    const bassQ: EarQuestion = {
      kind: "staff",
      prompt: "Lee esta nota grave en Clave de Fa.",
      clef: "bass",
      targetMidi: bassPicks[0].midi,
      answer: bassPicks[0].name,
      options: NOTE_OPTIONS,
    };

    const trebleQ: EarQuestion = {
      kind: "staff",
      prompt: "Lee esta nota en Clave de Sol.",
      clef: "treble",
      targetMidi: treblePicks[0].midi,
      answer: treblePicks[0].name,
      options: NOTE_OPTIONS,
    };

    const keyQuestions: EarQuestion[] = shuffle([
      {
        kind: "key-sig",
        prompt: "¿Qué tecla negra aparece obligatoria en la escala de Sol Mayor (G)?",
        playScale: [55, 57, 59, 60, 62, 64, 66, 67],
        answer: "fa#",
        options: [
          { id: "fa#", label: "Fa♯" },
          { id: "sib", label: "Si♭" },
          { id: "do#", label: "Do♯" },
          { id: "ninguna", label: "Ninguna" },
        ],
      },
      {
        kind: "key-sig",
        prompt: "¿Qué alteración define la escala de Fa Mayor (F)?",
        playScale: [53, 55, 57, 58, 60, 62, 64, 65],
        answer: "sib",
        options: [
          { id: "sib", label: "Si♭" },
          { id: "fa#", label: "Fa♯" },
          { id: "mib", label: "Mi♭" },
          { id: "ninguna", label: "Ninguna" },
        ],
      },
      {
        kind: "key-sig",
        prompt: "¿Cuáles son las dos teclas negras de Re Mayor (D)?",
        playScale: [62, 64, 66, 67, 69, 71, 73, 74],
        answer: "fa#-do#",
        options: [
          { id: "fa#-do#", label: "Fa♯ y Do♯" },
          { id: "fa#-sol#", label: "Fa♯ y Sol♯" },
          { id: "sib-mib", label: "Si♭ y Mi♭" },
          { id: "solo-fa#", label: "Solo Fa♯" },
        ],
      },
    ]);

    const secondBassOrKey: EarQuestion =
      Math.random() < 0.5
        ? {
            kind: "staff",
            prompt: "Segunda lectura en Clave de Fa (mano izquierda).",
            clef: "bass",
            targetMidi: bassPicks[1].midi,
            answer: bassPicks[1].name,
            options: NOTE_OPTIONS,
          }
        : keyQuestions[1];

    return shuffle([bassQ, trebleQ, keyQuestions[0], secondBassOrKey]);
  },
  buildHarmony: () =>
    shuffle([
      chordSpec(2, "maj", "Re mayor"),
      chordSpec(4, "min", "Mi menor"),
      chordSpec(2, "min", "Re menor"),
      chordSpec(10, "maj", "Si♭ mayor"),
      chordSpec(5, "maj", "Fa mayor"),
      chordSpec(7, "maj", "Sol mayor"),
    ]).slice(0, 3),
  buildRhythm: () =>
    Math.random() < 0.5
      ? {
          bpm: 80,
          beatsPerBar: 3,
          bars: [
            [0, 1, 2],
            [0, 2],
          ],
          title: "Pulso en 3/4 (Vals)",
          subtitle: "Compás 1: 1–2–3 · Compás 2: blanca (1–2) y negra (3).",
        }
      : {
          bpm: 86,
          beatsPerBar: 4,
          bars: [
            [0, 1, 2, 3],
            [0, 1, 2, 2.5, 3],
          ],
          title: "Pulso pop en 4/4",
          subtitle: "Compás 1 en negras · Compás 2 con acento pop y síncopa suave.",
        },
  progression: [
    chordSpec(7, "maj", "Sol mayor"),
    chordSpec(2, "maj", "Re mayor"),
    chordSpec(4, "min", "Mi menor"),
    chordSpec(0, "maj", "Do mayor"),
  ],
};

const BLUEPRINT_MOD_3: ExamBlueprint = {
  earSummary: "Compás 6/8, Sistema Nashville (1-4-5-6m) y tonalidades (4 preguntas)",
  harmonySummary: "Acordes de banda sin ayudas: add9, sus2, slash y E7 (3 acordes)",
  rhythmSummary: "Pulso compuesto 6/8 o groove con breaks (2 compases)",
  keyboardSummary: "Progresión C → G/B → Am → F en tu teclado real",
  harmonyRange: [55, 74],
  keyboardRange: [53, 72],
  buildEar: () => {
    const is68 = Math.random() < 0.5;
    const meterQ: EarQuestion = {
      kind: "meter",
      prompt: "Escucha el patrón de batería. ¿Está en 6/8 o en 4/4?",
      beatsPerBar: is68 ? 6 : 4,
      bpm: is68 ? 132 : 88,
      answer: is68 ? "6/8" : "4/4",
      options: [
        { id: "6/8", label: "6/8 (Compuesto)" },
        { id: "4/4", label: "4/4 (Binario)" },
      ],
    };

    const nashvillePool: EarQuestion[] = shuffle([
      {
        kind: "key-sig",
        prompt: "En Sistema Nashville en Sol (G), ¿qué acorde es el grado 5?",
        playScale: [55, 59, 62],
        answer: "D",
        options: [
          { id: "D", label: "D" },
          { id: "C", label: "C" },
          { id: "Em", label: "Em" },
          { id: "A", label: "A" },
        ],
      },
      {
        kind: "key-sig",
        prompt: "En Sistema Nashville en Re (D), ¿qué acorde corresponde al grado 6m?",
        playScale: [62, 66, 69],
        answer: "Bm",
        options: [
          { id: "Bm", label: "Bm" },
          { id: "G", label: "G" },
          { id: "A", label: "A" },
          { id: "Em", label: "Em" },
        ],
      },
      {
        kind: "key-sig",
        prompt: "En La Mayor (A), ¿qué acorde es el grado 4?",
        playScale: [57, 61, 64],
        answer: "D",
        options: [
          { id: "D", label: "D" },
          { id: "E", label: "E" },
          { id: "F#m", label: "F#m" },
          { id: "G", label: "G" },
        ],
      },
    ]);

    const keyAlterationQ: EarQuestion =
      Math.random() < 0.5
        ? {
            kind: "key-sig",
            prompt: "¿Cuáles son los 3 sostenidos de la escala de La Mayor (A)?",
            playScale: [57, 59, 61, 62, 64, 66, 68, 69],
            answer: "fa#-do#-sol#",
            options: [
              { id: "fa#-do#-sol#", label: "Fa♯, Do♯ y Sol♯" },
              { id: "fa#-do#", label: "Solo Fa♯ y Do♯" },
              { id: "fa#-do#-sol#-re#", label: "Fa♯, Do♯, Sol♯ y Re♯" },
              { id: "sib-mib", label: "Si♭ y Mi♭" },
            ],
          }
        : {
            kind: "key-sig",
            prompt: "¿Cuántos sostenidos tiene la tonalidad de Mi Mayor (E)?",
            playScale: [64, 66, 68, 69, 71, 73, 75, 76],
            answer: "4",
            options: [
              { id: "4", label: "4 (Fa♯, Do♯, Sol♯, Re♯)" },
              { id: "3", label: "3 (Fa♯, Do♯, Sol♯)" },
              { id: "2", label: "2 (Fa♯, Do♯)" },
              { id: "1", label: "1 (Fa♯)" },
            ],
          };

    return shuffle([meterQ, nashvillePool[0], nashvillePool[1], keyAlterationQ]);
  },
  buildHarmony: () =>
    shuffle([
      chordSpec(0, "add9", "Cadd9 (Do–Re–Mi–Sol)"),
      chordSpec(7, "sus2", "Gsus2 (Sol–La–Re)"),
      chordSpec(7, "maj", "G/B (Bajo obligado en Si)", 11),
      chordSpec(4, "dom7", "E7 (Mi–Sol♯–Si–Re)"),
      chordSpec(6, "min", "F♯m (Fa♯–La–Do♯)"),
      chordSpec(11, "min", "Bm (Si–Re–Fa♯)"),
    ]).slice(0, 3),
  buildRhythm: () =>
    Math.random() < 0.5
      ? {
          bpm: 132,
          beatsPerBar: 6,
          bars: [
            [0, 1, 2, 3, 4, 5],
            [0, 3, 4, 5],
          ],
          title: "Pulso compuesto 6/8",
          subtitle: "Acento principal en 1 y secundario en 4 (1-2-3 · 4-5-6).",
        }
      : {
          bpm: 90,
          beatsPerBar: 4,
          bars: [
            [0, 1, 2, 3],
            [0, 2, 2.5, 3.5],
          ],
          title: "Groove con cortes (breaks)",
          subtitle: "Compás 1 en negras · Compás 2 con corte seco en el 2 y regreso en 3.",
        },
  progression: [
    chordSpec(0, "maj", "Do mayor", 0),
    chordSpec(7, "maj", "Sol con bajo Si", 11),
    chordSpec(9, "min", "La menor", 9),
    chordSpec(5, "maj", "Fa mayor", 5),
  ],
};

const BLUEPRINT_MOD_4: ExamBlueprint = {
  earSummary: "ii–V–I vs IV–iv–I de oído, bemoles, blue note e intercambio modal (4 preguntas)",
  harmonySummary: "Voicings de estudio sin ayudas: Dm7, G7, Cmaj7, C♯dim7, Fm, Bbmaj7 (3 acordes)",
  rhythmSummary: "Pulso de escenario con síncopa y anticipación (2 compases)",
  keyboardSummary: "Misión Final C → F → Fm → C en tu teclado real",
  harmonyRange: [53, 72],
  keyboardRange: [57, 72],
  buildEar: () => {
    const isTwoFiveOne = Math.random() < 0.5;
    const progQ: EarQuestion = {
      kind: "prog",
      prompt: "Escucha la progresión de piano. ¿Cuál acaba de sonar?",
      chords: isTwoFiveOne
        ? [
            [62, 65, 69, 72],
            [55, 59, 62, 65],
            [60, 64, 67, 71],
          ]
        : [
            [65, 69, 72],
            [65, 68, 72],
            [60, 64, 67],
          ],
      answer: isTwoFiveOne ? "ii-V-I" : "IV-iv-I",
      options: [
        { id: "ii-V-I", label: "ii – V – I (Dm7 → G7 → Cmaj7)" },
        { id: "IV-iv-I", label: "IV – iv – I (F → Fm → C)" },
      ],
    };

    const ebKeyQ: EarQuestion = {
      kind: "key-sig",
      prompt: "¿Qué 3 bemoles tiene la tonalidad de Mi♭ Mayor (Eb)?",
      playScale: [63, 65, 67, 68, 70, 72, 74, 75],
      answer: "sib-mib-lab",
      options: [
        { id: "sib-mib-lab", label: "Si♭, Mi♭ y La♭" },
        { id: "sib-mib", label: "Solo Si♭ y Mi♭" },
        { id: "sib-mib-lab-reb", label: "Si♭, Mi♭, La♭ y Re♭" },
        { id: "fa#-do#", label: "Fa♯ y Do♯" },
      ],
    };

    const blueNoteQ: EarQuestion = {
      kind: "key-sig",
      prompt: "¿Cuál es la 'blue note' cromática de la Escala de Blues de Do?",
      playScale: [60, 63, 65, 66, 67, 70, 72],
      answer: "fa#",
      options: [
        { id: "fa#", label: "Fa♯ (♯4 / ♭5)" },
        { id: "re#", label: "Re♯" },
        { id: "si", label: "Si natural" },
        { id: "do#", label: "Do♯" },
      ],
    };

    const modalQ: EarQuestion = {
      kind: "key-sig",
      prompt: "En C → F → Fm → C, ¿qué recurso genera la transición nostálgica de F a Fm?",
      playScale: [65, 68, 72],
      answer: "intercambio",
      options: [
        { id: "intercambio", label: "Intercambio modal (iv prestado)" },
        { id: "dominante", label: "Dominante secundario" },
        { id: "slash", label: "Bajo invertido /5" },
        { id: "pentatonica", label: "Escala pentatónica" },
      ],
    };

    return shuffle([progQ, ebKeyQ, blueNoteQ, modalQ]);
  },
  buildHarmony: () =>
    shuffle([
      chordSpec(2, "m7", "Dm7 (Re–Fa–La–Do)"),
      chordSpec(7, "dom7", "G7 (Sol–Si–Re–Fa)"),
      chordSpec(0, "maj7", "Cmaj7 (Do–Mi–Sol–Si)"),
      chordSpec(1, "dim7", "C♯dim7 (Do♯–Mi–Sol–Sib)"),
      chordSpec(5, "min", "Fm (Fa–Lab–Do)"),
      chordSpec(10, "maj7", "B♭maj7 (Sib–Re–Fa–La)"),
    ]).slice(0, 3),
  buildRhythm: () => ({
    bpm: 92,
    beatsPerBar: 4,
    bars: [
      [0, 1.5, 2, 3.5],
      [0, 1, 2.5, 3.5],
    ],
    title: "Pulso de Escenario Pro (4/4)",
    subtitle: "Groove sincopado con anticipación limpia en el '4 y'.",
  }),
  progression: [
    chordSpec(0, "maj", "Do mayor"),
    chordSpec(5, "maj", "Fa mayor"),
    chordSpec(5, "min", "Fa menor (modal)"),
    chordSpec(0, "maj", "Do mayor"),
  ],
};

function blueprintFor(exam: ModuleExam): ExamBlueprint {
  if (exam.moduleNumber === 4) return BLUEPRINT_MOD_4;
  if (exam.moduleNumber === 3) return BLUEPRINT_MOD_3;
  if (exam.moduleNumber === 2) return BLUEPRINT_MOD_2;
  return BLUEPRINT_MOD_1;
}

export function ModuleExamRunner({
  exam,
  onClose,
}: {
  exam: ModuleExam;
  onClose: () => void;
}) {
  const blueprint = blueprintFor(exam);
  const { recordCurriculumResult, notify } = useAcademy();
  const audio = useAudioEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const [rhythmSpec, setRhythmSpec] = useState<RhythmSpec>(() =>
    blueprint.buildRhythm(),
  );
  const calibration = useRhythmCalibration({ bpm: rhythmSpec.bpm });
  const compensationRef = useRef(0);
  compensationRef.current = rhythmCompensation(
    calibration.stored,
    calibration.latency,
  ).seconds;

  const [phase, setPhase] = useState<ExamPhase>("intro");
  const [attempt, setAttempt] = useState(0);

  // Block 1: Ear & Staff Reading
  const [earQuestions, setEarQuestions] = useState<EarQuestion[]>(() =>
    blueprint.buildEar(),
  );
  const [earIndex, setEarIndex] = useState(0);
  const [earHits, setEarHits] = useState(0);
  const [earFeedback, setEarFeedback] = useState<{
    choice: string;
    correct: boolean;
    rightLabel: string;
  } | null>(null);

  // Block 2: Unassisted Harmony
  const [harmonyQuestions, setHarmonyQuestions] = useState<ChordSpec[]>(() =>
    blueprint.buildHarmony(),
  );
  const [harmonyIndex, setHarmonyIndex] = useState(0);
  const [harmonyHits, setHarmonyHits] = useState(0);
  const [pickedMidis, setPickedMidis] = useState<number[]>([]);
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [harmonyFeedback, setHarmonyFeedback] = useState<string | null>(null);

  // Block 3: Rhythm (2 clean bars)
  const [rhythmState, setRhythmState] = useState<"ready" | "countin" | "play">(
    "ready",
  );
  const [rhythmBarIndex, setRhythmBarIndex] = useState(0);
  const [rhythmBeat, setRhythmBeat] = useState(0);
  const [rhythmScore, setRhythmScore] = useState(0);
  const [rhythmFlash, setRhythmFlash] = useState<string | null>(null);
  const rhythmStartRef = useRef(0);
  const rhythmExpectedRef = useRef<
    Array<{ time: number; bar: number; judged: boolean }>
  >([]);
  const rhythmRafRef = useRef<number | null>(null);
  const rhythmTimersRef = useRef<number[]>([]);

  // Block 4: Live Real Keyboard Mission
  const progression = blueprint.progression;
  const [progIndex, setProgIndex] = useState(0);
  const [screenMode, setScreenMode] = useState(false);
  const [screenPicked, setScreenPicked] = useState<number[]>([]);
  const [screenWrongMidi, setScreenWrongMidi] = useState<number | null>(null);
  const [keyboardErrors, setKeyboardErrors] = useState(0);
  const [keyboardScore, setKeyboardScore] = useState(0);
  const cooldownUntilRef = useRef(0);

  // Summary scores
  const [earScore, setEarScore] = useState(0);
  const [harmonyScore, setHarmonyScore] = useState(0);
  const [savedResult, setSavedResult] = useState<{
    overall: number;
    passed: boolean;
    stars: 1 | 2 | 3;
    xp: number;
  } | null>(null);

  const listener = useLiveKeyboardListener({
    mode: "poly",
    enabled: phase === "keyboard" && !screenMode,
  });

  const timersRef = useRef<number[]>([]);
  const firstButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    for (const id of rhythmTimersRef.current) window.clearTimeout(id);
    rhythmTimersRef.current = [];
    if (rhythmRafRef.current !== null) {
      cancelAnimationFrame(rhythmRafRef.current);
      rhythmRafRef.current = null;
    }
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.dataset.lessonOpen = "true";
    firstButtonRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimers();
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      delete document.documentElement.dataset.lessonOpen;
    };
  }, [clearTimers]);

  const playEarPrompt = useCallback((question: EarQuestion) => {
    if (question.kind === "color") {
      const intervals = CHORD_QUALITIES[question.quality].intervals;
      audioRef.current.playChord(
        intervals.map((step) => question.rootMidi + step),
        1.4,
        0.75,
      );
    } else if (question.kind === "interval") {
      audioRef.current.playNote(question.rootMidi, 0.85, 0.78);
      const t = window.setTimeout(() => {
        audioRef.current.playNote(
          question.rootMidi + question.semitones,
          1.1,
          0.78,
        );
      }, 420);
      timersRef.current.push(t);
    } else if (question.kind === "key-sig" && question.playScale?.length) {
      question.playScale.forEach((midi, idx) => {
        const t = window.setTimeout(() => {
          audioRef.current.playNote(midi, 0.38, 0.72);
        }, idx * 170);
        timersRef.current.push(t);
      });
    } else if (question.kind === "meter") {
      const spb = 60 / question.bpm;
      const totalClicks = question.beatsPerBar * 2;
      for (let i = 0; i < totalClicks; i += 1) {
        const step = i % question.beatsPerBar;
        const kind =
          step === 0
            ? "kick"
            : question.beatsPerBar === 6 && step === 3
              ? "woodblock"
              : question.beatsPerBar === 4 && (step === 1 || step === 3)
                ? "snare"
                : "click";
        const t = window.setTimeout(() => {
          audioRef.current.playPercussion(kind, { accent: step === 0 });
        }, i * spb * 1000);
        timersRef.current.push(t);
      }
    } else if (question.kind === "prog") {
      question.chords.forEach((chord, idx) => {
        const t = window.setTimeout(() => {
          audioRef.current.playChord(chord, 0.72, 0.78);
        }, idx * 680);
        timersRef.current.push(t);
      });
    }
  }, []);

  useEffect(() => {
    if (phase !== "ear") return;
    const q = earQuestions[earIndex];
    if (!q || q.kind === "staff") return;
    const t = window.setTimeout(() => playEarPrompt(q), 220);
    return () => window.clearTimeout(t);
  }, [phase, earIndex, earQuestions, playEarPrompt]);

  const resetExam = useCallback(() => {
    clearTimers();
    listener.stopMic();
    setEarQuestions(blueprint.buildEar());
    setEarIndex(0);
    setEarHits(0);
    setEarFeedback(null);
    setEarScore(0);

    setHarmonyQuestions(blueprint.buildHarmony());
    setHarmonyIndex(0);
    setHarmonyHits(0);
    setPickedMidis([]);
    setWrongMidi(null);
    setHarmonyFeedback(null);
    setHarmonyScore(0);

    setRhythmSpec(blueprint.buildRhythm());
    setRhythmState("ready");
    setRhythmBarIndex(0);
    setRhythmBeat(0);
    setRhythmScore(0);
    setRhythmFlash(null);

    setProgIndex(0);
    setScreenMode(false);
    setScreenPicked([]);
    setScreenWrongMidi(null);
    setKeyboardErrors(0);
    setKeyboardScore(0);
    setSavedResult(null);
    setAttempt((a) => a + 1);
    setPhase("ear");
  }, [blueprint, clearTimers, listener]);

  const answerEar = (choiceId: string) => {
    if (earFeedback) return;
    const q = earQuestions[earIndex];
    if (!q) return;
    const correct = choiceId === q.answer;
    const nextHits = earHits + (correct ? 1 : 0);
    if (correct) setEarHits(nextHits);
    const rightLabel =
      q.options.find((opt) => opt.id === q.answer)?.label ?? q.answer;
    setEarFeedback({ choice: choiceId, correct, rightLabel });

    const t = window.setTimeout(() => {
      setEarFeedback(null);
      if (earIndex + 1 < earQuestions.length) {
        setEarIndex((i) => i + 1);
      } else {
        setEarScore(Math.round((nextHits / earQuestions.length) * 100));
        setPhase("harmony");
      }
    }, 760);
    timersRef.current.push(t);
  };

  const handleHarmonyKeyPress = (midi: number) => {
    if (harmonyFeedback) return;
    audioRef.current.playNote(midi, 1.0, 0.78);
    if (pickedMidis.includes(midi)) {
      setPickedMidis((prev) => prev.filter((m) => m !== midi));
      return;
    }

    const next = [...pickedMidis, midi];
    setPickedMidis(next);
    const q = harmonyQuestions[harmonyIndex];
    if (!q) return;
    if (next.length < q.pcs.length) return;

    const pickedPcs = new Set(next.map(midiToPc));
    const bassMatches =
      q.bassPc === undefined || midiToPc(Math.min(...next)) === q.bassPc;
    const exactMatch =
      pickedPcs.size === q.pcs.length &&
      q.pcs.every((pc) => pickedPcs.has(pc)) &&
      bassMatches;

    const nextHits = harmonyHits + (exactMatch ? 1 : 0);
    if (exactMatch) {
      setHarmonyHits(nextHits);
      audioRef.current.playChord(next, 1.1, 0.72);
      setHarmonyFeedback(`Correcto · ${q.symbol}`);
    } else {
      setWrongMidi(midi);
      const expectedNames = q.pcs.map((pc) => SOLFEGE[pc]).join(" - ");
      setHarmonyFeedback(`Era ${q.symbol} (${expectedNames})`);
    }

    const t = window.setTimeout(() => {
      setWrongMidi(null);
      setPickedMidis([]);
      setHarmonyFeedback(null);
      if (harmonyIndex + 1 < harmonyQuestions.length) {
        setHarmonyIndex((i) => i + 1);
      } else {
        setHarmonyScore(Math.round((nextHits / harmonyQuestions.length) * 100));
        setPhase("rhythm");
      }
    }, 900);
    timersRef.current.push(t);
  };

  const finishRhythm = useCallback(() => {
    if (rhythmRafRef.current !== null) {
      cancelAnimationFrame(rhythmRafRef.current);
      rhythmRafRef.current = null;
    }
    const expected = rhythmExpectedRef.current;
    const hits = expected.filter((h) => h.judged).length;
    const pct = expected.length ? Math.round((hits / expected.length) * 100) : 0;
    setRhythmScore(pct);
    setRhythmState("ready");
    setPhase("keyboard");
  }, []);

  const startRhythmBlock = useCallback(async () => {
    clearTimers();
    await audioRef.current.unlock();
    const { bpm, beatsPerBar, bars } = rhythmSpec;
    const spb = 60 / bpm;
    const startAt = audioRef.current.now() + 0.1;
    const countInSec = beatsPerBar * spb;
    const barSec = beatsPerBar * spb;

    rhythmStartRef.current = startAt;
    rhythmExpectedRef.current = [
      ...bars[0].map((beat) => ({
        time: countInSec + beat * spb,
        bar: 0,
        judged: false,
      })),
      ...bars[1].map((beat) => ({
        time: countInSec + barSec + beat * spb,
        bar: 1,
        judged: false,
      })),
    ];

    for (let b = 0; b < beatsPerBar; b += 1) {
      const when = startAt + b * spb;
      const delay = Math.max(0, (when - audioRef.current.now()) * 1000 - 40);
      rhythmTimersRef.current.push(
        window.setTimeout(() => {
          audioRef.current.playPercussion("click", {
            accent: b === 0,
            when,
          });
        }, delay),
      );
    }

    for (let bar = 0; bar < 2; bar += 1) {
      for (let b = 0; b < beatsPerBar; b += 1) {
        const when = startAt + countInSec + bar * barSec + b * spb;
        const delay = Math.max(0, (when - audioRef.current.now()) * 1000 - 40);
        rhythmTimersRef.current.push(
          window.setTimeout(() => {
            audioRef.current.playPercussion("click", {
              accent: b === 0,
              when,
            });
          }, delay),
        );
      }
    }

    setRhythmState("countin");
    setRhythmBarIndex(0);
    setRhythmBeat(1);

    const totalSec = countInSec + 2 * barSec + 0.25;
    const loop = () => {
      const elapsed = audioRef.current.now() - rhythmStartRef.current;
      if (elapsed >= totalSec) {
        finishRhythm();
        return;
      }
      if (elapsed < countInSec) {
        setRhythmState("countin");
        setRhythmBeat(Math.min(beatsPerBar, Math.floor(elapsed / spb) + 1));
      } else {
        const activeElapsed = elapsed - countInSec;
        const barIdx = activeElapsed >= barSec ? 1 : 0;
        const barOffset = activeElapsed - barIdx * barSec;
        setRhythmState("play");
        setRhythmBarIndex(barIdx);
        setRhythmBeat(Math.min(beatsPerBar, Math.floor(barOffset / spb) + 1));
      }
      rhythmRafRef.current = requestAnimationFrame(loop);
    };
    rhythmRafRef.current = requestAnimationFrame(loop);
  }, [clearTimers, finishRhythm, rhythmSpec]);

  const handleRhythmTap = useCallback(() => {
    if (rhythmState !== "play" && rhythmState !== "countin") return;
    const rawElapsed = audioRef.current.now() - rhythmStartRef.current;
    const adjusted = rawElapsed - compensationRef.current;
    audioRef.current.playPercussion("kick", { accent: true });

    let bestIdx = -1;
    let bestAbs = Infinity;
    const list = rhythmExpectedRef.current;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].judged) continue;
      const delta = adjusted - list[i].time;
      if (delta >= -0.17 && delta <= 0.25) {
        const abs = Math.abs(delta);
        if (abs < bestAbs) {
          bestAbs = abs;
          bestIdx = i;
        }
      }
    }

    if (bestIdx >= 0) {
      list[bestIdx].judged = true;
      setRhythmFlash(bestAbs <= 0.08 ? "Exacto" : "Bien");
    } else {
      setRhythmFlash("Fuera de pulso");
    }
  }, [rhythmState]);

  const finalizeExam = useCallback(
    async (finalKeyboardScore: number) => {
      listener.stopMic();
      const overall = Math.round(
        (earScore + harmonyScore + rhythmScore + finalKeyboardScore) / 4,
      );
      const passed = overall >= exam.passThreshold;
      const stars = starsForAccuracy(overall);
      setKeyboardScore(finalKeyboardScore);

      if (passed) {
        try {
          const res = await recordCurriculumResult({
            nodeId: exam.id,
            stars,
            accuracy: overall,
          });
          setSavedResult({
            overall,
            passed: true,
            stars: res.stars as 1 | 2 | 3,
            xp: res.xp,
          });
        } catch {
          notify(
            "Aprobaste el examen, pero no pudimos guardar ahora mismo.",
            "warning",
          );
          setSavedResult({ overall, passed: true, stars, xp: exam.xp });
        }
      } else {
        setSavedResult({ overall, passed: false, stars: 1, xp: 0 });
      }
      setPhase("result");
    },
    [
      earScore,
      exam.id,
      exam.passThreshold,
      exam.xp,
      harmonyScore,
      listener,
      notify,
      recordCurriculumResult,
      rhythmScore,
    ],
  );

  // Advance Block 4 automatically when live MIDI/mic confirms the target chord.
  useEffect(() => {
    if (phase !== "keyboard" || screenMode) return;
    const target = progression[progIndex];
    if (!target || !listener.liveChord) return;
    if (performance.now() < cooldownUntilRef.current) return;

    if (
      listener.liveChord.rootPc === target.rootPc &&
      listener.liveChord.quality === target.quality
    ) {
      if (
        listener.inputSource === "midi" &&
        target.bassPc !== undefined &&
        listener.liveChord.bassPc !== undefined &&
        listener.liveChord.bassPc !== target.bassPc
      ) {
        return;
      }
      cooldownUntilRef.current = performance.now() + 420;
      listener.resetDetection();
      if (progIndex + 1 < progression.length) {
        setProgIndex((i) => i + 1);
      } else {
        void finalizeExam(100);
      }
    }
  }, [finalizeExam, listener, phase, progIndex, progression, screenMode]);

  const handleScreenChordKey = (midi: number) => {
    if (phase !== "keyboard" || !screenMode) return;
    const target = progression[progIndex];
    if (!target) return;

    audioRef.current.playNote(midi, 0.9, 0.78);
    if (screenPicked.includes(midi)) {
      setScreenPicked((prev) => prev.filter((m) => m !== midi));
      return;
    }

    const next = [...screenPicked, midi];
    setScreenPicked(next);
    if (next.length < target.pcs.length) return;

    const pcs = new Set(next.map(midiToPc));
    const bassOk =
      target.bassPc === undefined || midiToPc(Math.min(...next)) === target.bassPc;
    const exact =
      pcs.size === target.pcs.length &&
      target.pcs.every((pc) => pcs.has(pc)) &&
      bassOk;

    if (exact) {
      audioRef.current.playChord(next, 0.9, 0.72);
      const t = window.setTimeout(() => {
        setScreenPicked([]);
        if (progIndex + 1 < progression.length) {
          setProgIndex((i) => i + 1);
        } else {
          const finalKb = Math.max(40, 100 - keyboardErrors * 15);
          void finalizeExam(finalKb);
        }
      }, 360);
      timersRef.current.push(t);
    } else {
      setScreenWrongMidi(midi);
      setKeyboardErrors((e) => e + 1);
      const t = window.setTimeout(() => {
        setScreenWrongMidi(null);
        setScreenPicked([]);
      }, 460);
      timersRef.current.push(t);
    }
  };

  if (typeof document === "undefined") return null;

  const progressPct =
    phase === "intro"
      ? 6
      : phase === "ear"
        ? 12 + ((earIndex + 1) / earQuestions.length) * 20
        : phase === "harmony"
          ? 34 + ((harmonyIndex + 1) / harmonyQuestions.length) * 22
          : phase === "rhythm"
            ? 68
            : phase === "keyboard"
              ? 76 + (progIndex / progression.length) * 22
              : 100;

  const blockLabel =
    phase === "intro"
      ? "Introducción"
      : phase === "ear"
        ? "Bloque 1 de 4 · Oído y Lectura"
        : phase === "harmony"
          ? "Bloque 2 de 4 · Armonía"
          : phase === "rhythm"
            ? "Bloque 3 de 4 · Pulso"
            : phase === "keyboard"
              ? "Bloque 4 de 4 · Teclado Real"
              : "Resultado final";

  const currentEar = earQuestions[earIndex];
  const currentHarmony = harmonyQuestions[harmonyIndex];
  const currentProg = progression[progIndex];

  const liveHeardSymbol =
    listener.liveChord?.chordSymbol ?? listener.candidateChord?.chordSymbol ?? null;

  return createPortal(
    <motion.div
      key={attempt}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="lesson-sheet fixed inset-0 z-[70] overflow-y-auto overflow-x-hidden overscroll-contain bg-[#F5F7FC]"
      role="dialog"
      aria-modal="true"
      aria-label={exam.title}
    >
      <div className="mx-auto min-h-dvh w-full max-w-[540px] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] pt-[calc(env(safe-area-inset-top,0px)+1rem)] sm:px-7">
        <header className="sticky top-0 z-20 mb-6 bg-[#F5F7FC]/90 pb-3 pt-1 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              ref={firstButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Cerrar examen"
              className="grid h-10 w-10 flex-none place-items-center rounded-full border border-[#E2E8F0] bg-white text-[#5B6B82] shadow-sm transition-colors hover:text-[#0F172A]"
            >
              <X size={18} />
            </button>
            <div className="flex-1 space-y-1.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-[width] duration-300"
                  style={{ width: `${Math.round(progressPct)}%` }}
                />
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5B6B82]">
                {blockLabel}
              </p>
            </div>
          </div>
        </header>

        {phase === "intro" && (
          <div className="space-y-5 rounded-3xl border border-amber-200 bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-amber-700">
              <Award size={14} />
              Test de Consolidación · Nivel {exam.afterLevel}
            </div>
            <h1 className="font-display text-[26px] font-bold leading-tight text-[#0F172A]">
              {exam.title}
            </h1>
            <p className="text-[14px] leading-relaxed text-[#5B6B82]">
              Evaluación real sin pistas visuales ni teclas iluminadas. Necesitas{" "}
              <strong className="text-[#0F172A]">{exam.passThreshold}%</strong>{" "}
              para sellar el Módulo {exam.moduleNumber} y ganar{" "}
              <strong className="text-[#2563EB]">+{exam.xp} XP</strong>.
            </p>
            <ul className="space-y-2 rounded-2xl bg-[#F5F7FC] p-4 text-[13px] font-medium text-[#0F172A]">
              <li>1. {blueprint.earSummary}</li>
              <li>2. {blueprint.harmonySummary}</li>
              <li>3. {blueprint.rhythmSummary}</li>
              <li>4. {blueprint.keyboardSummary}</li>
            </ul>
            <button
              type="button"
              onClick={() => setPhase("ear")}
              className="neu-button neu-button--primary w-full"
            >
              Comenzar examen
            </button>
          </div>
        )}

        {phase === "ear" && currentEar && (
          <div className="space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B82]">
              <span>
                Pregunta {earIndex + 1} de {earQuestions.length}
              </span>
              <span className="text-[#2563EB]">{earHits} aciertos</span>
            </div>

            <h2 className="font-display text-[20px] font-bold text-[#0F172A]">
              {currentEar.prompt}
            </h2>

            {currentEar.kind === "staff" ? (
              <StaffNoteSvg midi={currentEar.targetMidi} clef={currentEar.clef} />
            ) : (
              <div className="flex justify-center py-3">
                <button
                  type="button"
                  onClick={() => playEarPrompt(currentEar)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-5 py-3 text-[14px] font-semibold text-[#2563EB] transition-transform active:scale-95"
                >
                  <Volume2 size={18} />
                  {currentEar.kind === "key-sig"
                    ? "Escuchar la escala"
                    : "Volver a escuchar"}
                </button>
              </div>
            )}

            <div
              className={cn(
                "grid gap-2.5",
                currentEar.options.length > 4 ? "grid-cols-4" : "grid-cols-2",
              )}
            >
              {currentEar.options.map((opt) => {
                const selected = earFeedback?.choice === opt.id;
                const isAnswer = earFeedback && opt.id === currentEar.answer;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(earFeedback)}
                    onClick={() => answerEar(opt.id)}
                    className={cn(
                      "min-h-[48px] rounded-2xl border px-3 py-2.5 text-[14px] font-bold transition-colors",
                      isAnswer
                        ? "border-[#10B981] bg-emerald-50 text-[#047857]"
                        : selected && !earFeedback?.correct
                          ? "border-rose-300 bg-rose-50 text-rose-700"
                          : "border-[#E2E8F0] bg-[#F5F7FC] text-[#0F172A] hover:border-[#2563EB]",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {earFeedback && (
              <p
                className={cn(
                  "text-center text-[13px] font-semibold",
                  earFeedback.correct ? "text-[#10B981]" : "text-rose-600",
                )}
              >
                {earFeedback.correct
                  ? "¡Correcto!"
                  : `Incorrecto · Era ${earFeedback.rightLabel}`}
              </p>
            )}
          </div>
        )}

        {phase === "harmony" && currentHarmony && (
          <div className="space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B82]">
              <span>
                Acorde {harmonyIndex + 1} de {harmonyQuestions.length}
              </span>
              <span className="text-[#2563EB]">Sin teclas guía</span>
            </div>

            <div className="text-center">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#5B6B82]">
                Arma el acorde
              </p>
              <h2 className="mt-1 font-display text-[30px] font-bold text-[#0F172A]">
                {currentHarmony.symbol}
              </h2>
              <p className="text-[13px] text-[#5B6B82]">
                {currentHarmony.label} · Toca {currentHarmony.pcs.length} notas distintas
              </p>
            </div>

            <LessonKeyboard
              startMidi={blueprint.harmonyRange[0]}
              endMidi={blueprint.harmonyRange[1]}
              highlighted={[]}
              picked={pickedMidis}
              wrongMidi={wrongMidi}
              showLabels={false}
              onPress={handleHarmonyKeyPress}
            />

            <p
              className={cn(
                "min-h-[20px] text-center text-[13px] font-semibold",
                harmonyFeedback?.startsWith("Correcto")
                  ? "text-[#10B981]"
                  : harmonyFeedback
                    ? "text-rose-600"
                    : "text-[#5B6B82]",
              )}
            >
              {harmonyFeedback ??
                `${pickedMidis.length}/${currentHarmony.pcs.length} notas seleccionadas`}
            </p>
          </div>
        )}

        {phase === "rhythm" && (
          <div className="space-y-6 rounded-3xl border border-[#E2E8F0] bg-white p-6 text-center shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="space-y-1">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#2563EB]">
                Pulso · {rhythmSpec.beatsPerBar === 6 ? "6/8" : `${rhythmSpec.beatsPerBar}/4`} ·{" "}
                {rhythmSpec.bpm} BPM
              </p>
              <h2 className="font-display text-[22px] font-bold text-[#0F172A]">
                {rhythmSpec.title}
              </h2>
              <p className="text-[13px] text-[#5B6B82]">{rhythmSpec.subtitle}</p>
            </div>

            <div
              className={cn(
                "flex items-center justify-center",
                rhythmSpec.beatsPerBar === 6 ? "gap-1.5" : "gap-3",
              )}
            >
              {Array.from({ length: rhythmSpec.beatsPerBar }, (_, i) => i + 1).map(
                (num) => (
                  <div key={num} className="flex items-center">
                    {rhythmSpec.beatsPerBar === 6 && num === 4 && (
                      <span className="mx-1 text-[15px] font-bold text-[#94A3B8]">
                        ·
                      </span>
                    )}
                    <div
                      className={cn(
                        "grid place-items-center rounded-2xl border font-bold transition-colors",
                        rhythmSpec.beatsPerBar === 6
                          ? "h-10 w-10 text-[15px]"
                          : "h-12 w-12 text-[16px]",
                        rhythmBeat === num && rhythmState !== "ready"
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                      )}
                    >
                      {num}
                    </div>
                  </div>
                ),
              )}
            </div>

            {rhythmState === "ready" ? (
              <button
                type="button"
                onClick={() => void startRhythmBlock()}
                className="neu-button neu-button--primary w-full gap-2"
              >
                <Play size={16} />
                Iniciar 2 compases
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-[13px] font-semibold text-[#5B6B82]">
                  {rhythmState === "countin"
                    ? `Prepárate… cuenta ${Array.from(
                        { length: rhythmSpec.beatsPerBar },
                        (_, i) => i + 1,
                      ).join(", ")}`
                    : `Tu turno · Compás ${rhythmBarIndex + 1} de 2`}
                </p>
                <button
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    handleRhythmTap();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleRhythmTap();
                    }
                  }}
                  className="grid h-36 w-full select-none touch-manipulation place-items-center rounded-3xl bg-[#0B0F19] text-white shadow-lg active:scale-[0.98]"
                >
                  <span className="flex flex-col items-center gap-2">
                    <Hand size={28} />
                    <span className="text-[15px] font-bold">
                      Toca aquí al pulso
                    </span>
                  </span>
                </button>
                <p className="min-h-[20px] text-[12px] font-semibold text-[#2563EB]">
                  {rhythmFlash ?? "Escucha el metrónomo"}
                </p>
              </div>
            )}
          </div>
        )}

        {phase === "keyboard" && currentProg && (
          <div className="space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#2563EB]">
                  Misión en Teclado Real
                </p>
                <h2 className="font-display text-[20px] font-bold text-[#0F172A]">
                  Toca {progression.map((c) => c.symbol).join(" → ")}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F5F7FC] px-3 py-1 text-[11px] font-semibold text-[#5B6B82]">
                {listener.inputSource === "midi" ? (
                  <>
                    <Usb size={12} className="text-[#10B981]" />
                    MIDI USB
                  </>
                ) : listener.inputSource === "mic" ? (
                  <>
                    <Mic size={12} className="text-[#2563EB]" />
                    Micrófono
                  </>
                ) : (
                  <>
                    <Piano size={12} className="text-[#5B6B82]" />
                    En pantalla
                  </>
                )}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {progression.map((item, idx) => {
                const done = idx < progIndex;
                const current = idx === progIndex;
                return (
                  <div
                    key={item.symbol}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-2xl border py-3 transition-colors",
                      done
                        ? "border-[#10B981] bg-emerald-50 text-[#047857]"
                        : current
                          ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                          : "border-[#E2E8F0] bg-[#F5F7FC] text-[#94A3B8]",
                    )}
                  >
                    <span className="flex items-center gap-1 font-display text-[18px] font-bold">
                      {done && <Check size={14} />}
                      {item.symbol}
                    </span>
                    <span className="text-[11px] font-medium">{item.label}</span>
                  </div>
                );
              })}
            </div>

            {!screenMode ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#DBEAFE] bg-[#EAF1FF]/70 p-4 text-center">
                  <p className="text-[12px] font-semibold text-[#5B6B82]">
                    Acorde actual:{" "}
                    <strong className="text-[#0F172A]">{currentProg.symbol}</strong>
                  </p>
                  <p className="mt-1 font-display text-[18px] font-bold text-[#2563EB]">
                    {listener.isListening
                      ? `Escuchando: ${liveHeardSymbol ?? "toca el acorde…"}`
                      : "Coloca tu celular en el atril del teclado"}
                  </p>
                  {listener.isListening && listener.inputSource === "mic" && (
                    <div className="mx-auto mt-3 h-1.5 w-40 overflow-hidden rounded-full bg-white">
                      <div
                        className="h-full rounded-full bg-[#10B981] transition-[width] duration-75"
                        style={{
                          width: `${Math.round(listener.rmsLevel * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                  {listener.error && (
                    <p className="mt-2 text-[12px] font-medium text-rose-600">
                      {listener.error}
                    </p>
                  )}
                </div>

                {!listener.isListening && (
                  <button
                    type="button"
                    onClick={() => void listener.startMic()}
                    className="neu-button neu-button--primary w-full gap-2"
                  >
                    <Mic size={16} />
                    Escuchar mi teclado
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    listener.setScreenMode();
                    setScreenMode(true);
                  }}
                  className="w-full rounded-full border border-[#E2E8F0] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#5B6B82] hover:text-[#0F172A]"
                >
                  No tengo teclado cerca / Usar piano en pantalla
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-center text-[13px] font-semibold text-[#5B6B82]">
                  Arma <strong className="text-[#0F172A]">{currentProg.symbol}</strong>{" "}
                  ({currentProg.label}) · {screenPicked.length}/{currentProg.pcs.length} notas
                </p>
                <LessonKeyboard
                  startMidi={blueprint.keyboardRange[0]}
                  endMidi={blueprint.keyboardRange[1]}
                  highlighted={[]}
                  picked={screenPicked}
                  wrongMidi={screenWrongMidi}
                  showLabels={false}
                  onPress={handleScreenChordKey}
                />
                <button
                  type="button"
                  onClick={() => {
                    setScreenMode(false);
                    setScreenPicked([]);
                  }}
                  className="w-full text-center text-[12px] font-semibold text-[#2563EB] hover:underline"
                >
                  Volver a escuchar teclado real
                </button>
              </div>
            )}
          </div>
        )}

        {phase === "result" && savedResult && (
          <div className="space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-6 text-center shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#EAF1FF] text-[#2563EB]">
              {savedResult.passed ? <Sparkles size={26} /> : <Award size={26} />}
            </div>

            <div>
              <h2 className="font-display text-[26px] font-bold text-[#0F172A]">
                {savedResult.passed
                  ? `¡Módulo ${exam.moduleNumber} consolidado!`
                  : "Casi lo tienes"}
              </h2>
              <p className="mt-1 text-[14px] text-[#5B6B82]">
                Puntuación total:{" "}
                <strong className="text-[#0F172A]">{savedResult.overall}%</strong>{" "}
                (mínimo {exam.passThreshold}%)
              </p>
            </div>

            {savedResult.passed && exam.moduleNumber === 4 && (
              <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7]/70 to-white px-4 py-3 text-left">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-amber-700">
                  Certificación Completa · 20/20 Niveles
                </p>
                <p className="mt-0.5 font-display text-[17px] font-bold text-[#0F172A]">
                  ¡Graduado Leo Academy!
                </p>
                <p className="mt-0.5 text-[12px] text-[#5B6B82]">
                  Completaste los 4 módulos del pensum de piano: ritmo, lectura, armonía moderna e interpretación en teclado real.
                </p>
              </div>
            )}

            {savedResult.passed && (
              <div className="flex flex-col items-center gap-2">
                <Stars value={savedResult.stars} />
                <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-bold text-[#10B981]">
                  +{savedResult.xp} XP guardados
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-left">
              {[
                { label: "Oído y Lectura", score: earScore },
                { label: "Armonía", score: harmonyScore },
                { label: "Pulso", score: rhythmScore },
                { label: "Teclado real", score: keyboardScore },
              ].map((area) => {
                const weak = area.score < exam.passThreshold;
                return (
                  <div
                    key={area.label}
                    className={cn(
                      "rounded-2xl border p-3",
                      weak && !savedResult.passed
                        ? "border-amber-300 bg-amber-50/70"
                        : "border-[#E2E8F0] bg-[#F5F7FC]",
                    )}
                  >
                    <p className="text-[11px] font-semibold text-[#5B6B82]">
                      {area.label}
                    </p>
                    <p className="mt-0.5 font-display text-[18px] font-bold text-[#0F172A]">
                      {area.score}%
                    </p>
                    {weak && !savedResult.passed && (
                      <p className="text-[11px] font-semibold text-amber-700">
                        Área por reforzar
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              {!savedResult.passed && (
                <button
                  type="button"
                  onClick={resetExam}
                  className="neu-button neu-button--primary w-full gap-2"
                >
                  <RotateCcw size={16} />
                  Reintentar examen
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={cn(
                  "w-full",
                  savedResult.passed
                    ? "neu-button neu-button--primary"
                    : "rounded-full border border-[#E2E8F0] bg-white py-3 text-[14px] font-semibold text-[#5B6B82]",
                )}
              >
                Volver al camino
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>,
    document.body,
  );
}
