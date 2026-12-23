"use client";

export type BeatLane = 0 | 1 | 2 | 3;

export type BeatNote = {
  /** Beat index from song start (0 = beat 1 of bar 1). */
  beat: number;
  lane: BeatLane;
  /** Length in beats for golden Hold Notes. Omit or 0 for tap notes. */
  duration?: number;
  /** Optional MIDI pitch used when the track runs in built-in Grand Piano mode (no MP3 yet). */
  midi?: number;
};

export type BeatTrack = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  crownsRequired: number;
  /** Beat index where the Chorus / Drop explodes visually. */
  dropBeat: number;
  /** Total beats in the song (for progress & clean finish). */
  totalBeats: number;
  /** Optional real studio MP3 path inside /public (e.g. "/audio/tracks/himno-pop.mp3"). */
  audioUrl?: string;
  /** Optional second stem (melody/piano) for Guitar-Hero-style mute-on-miss. */
  leadAudioUrl?: string;
  /** Optional start offset in seconds if MP3 has leading silence. */
  offsetSeconds?: number;
  /** Stage backdrop image at the horizon. */
  stageImage: string;
  /** Album cover gradient accents (CSS hex). */
  coverFrom: string;
  coverTo: string;
  /** Backing chords for built-in mode when no MP3 is attached yet. */
  fallbackChords: number[][];
  notes: BeatNote[];
};

function laneFromMidi(midi: number, prevLane: BeatLane, prevMidi: number): BeatLane {
  if (midi === prevMidi) return ((prevLane + 1) % 4) as BeatLane;
  if (midi > prevMidi) {
    const up = Math.min(3, prevLane + (midi - prevMidi >= 4 ? 2 : 1));
    return (up === prevLane ? (prevLane + 1) % 4 : up) as BeatLane;
  }
  const down = Math.max(0, prevLane - (prevMidi - midi >= 4 ? 2 : 1));
  return (down === prevLane ? (prevLane + 3) % 4 : down) as BeatLane;
}

/**
 * Helper to author musical phrases cleanly as [beat, midi, duration?] tuples
 * with ergonomic 4-lane mapping and intentional Hold Notes on long phrases.
 */
function buildChart(
  phrase: Array<[number, number, number?]>,
  loops = 2,
  phraseBeats = 16,
): BeatNote[] {
  const notes: BeatNote[] = [];
  let prevLane: BeatLane = 1;
  let prevMidi = phrase[0]?.[1] ?? 64;

  for (let loop = 0; loop < loops; loop += 1) {
    const baseBeat = loop * phraseBeats;
    for (let i = 0; i < phrase.length; i += 1) {
      const [b, midi, duration] = phrase[i];
      const lane: BeatLane =
        notes.length === 0 ? 1 : laneFromMidi(midi, prevLane, prevMidi);
      prevLane = lane;
      prevMidi = midi;
      notes.push({
        beat: baseBeat + b,
        lane,
        midi,
        ...(duration && duration > 0 ? { duration } : {}),
      });
    }
  }
  return notes;
}

export const BEATSTAR_TRACKS: BeatTrack[] = [
  {
    id: "himno-pop",
    title: "HIMNO POP",
    artist: "Leo Studio",
    genre: "POP · 4 ACORDES",
    bpm: 112,
    crownsRequired: 0,
    dropBeat: 16,
    totalBeats: 48,
    stageImage: "/images/games/stage-stadium.jpg",
    coverFrom: "#1E3A8A",
    coverTo: "#D97706",
    fallbackChords: [
      [48, 55, 60], // C
      [43, 50, 55], // G
      [45, 52, 57], // Am
      [41, 48, 53], // F
    ],
    notes: buildChart(
      [
        [0, 67], [0.5, 67], [1, 69], [2, 67, 1.5],
        [4, 64], [5, 64], [6, 62, 1.5],
        [8, 67], [8.5, 67], [9, 69], [10, 72, 1.5],
        [12, 71], [13, 67], [14, 64, 1.5],
      ],
      3,
      16,
    ),
  },
  {
    id: "lofi-nocturno",
    title: "LO-FI NOCTURNO",
    artist: "Leo Studio",
    genre: "CHILL GROOVE",
    bpm: 94,
    crownsRequired: 0,
    dropBeat: 16,
    totalBeats: 48,
    stageImage: "/images/games/stage-stadium.jpg",
    coverFrom: "#312E81",
    coverTo: "#0EA5E9",
    fallbackChords: [
      [45, 52, 57, 60], // Am7
      [41, 48, 53, 57], // Fmaj7
      [48, 55, 60, 64], // Cmaj7
      [43, 50, 55, 59], // G6
    ],
    notes: buildChart(
      [
        [0, 64], [1, 67], [2, 71, 1.5],
        [4, 69], [5, 67], [6, 64, 1.5],
        [8, 60], [9, 64], [10, 67, 1.5],
        [12, 69], [13, 67], [14, 62, 1.5],
      ],
      3,
      16,
    ),
  },
  {
    id: "oda-epica",
    title: "ODA ÉPICA",
    artist: "Beethoven · Stadium",
    genre: "CLÁSICO LIVE",
    bpm: 118,
    crownsRequired: 0,
    dropBeat: 16,
    totalBeats: 48,
    stageImage: "/images/games/stage-stadium.jpg",
    coverFrom: "#0F172A",
    coverTo: "#F59E0B",
    fallbackChords: [
      [48, 55, 60], // C
      [43, 50, 55], // G
      [45, 52, 57], // Am
      [43, 50, 55], // G
    ],
    notes: buildChart(
      [
        [0, 64], [1, 64], [2, 65], [3, 67],
        [4, 67], [5, 65], [6, 64], [7, 62],
        [8, 60], [9, 60], [10, 62], [11, 64],
        [12, 64, 1.25], [13.5, 62], [14, 62, 1.5],
      ],
      3,
      16,
    ),
  },
  {
    id: "para-elisa",
    title: "PARA ELISA REMIX",
    artist: "Beethoven · Club",
    genre: "NEOCLÁSICO",
    bpm: 126,
    crownsRequired: 1,
    dropBeat: 16,
    totalBeats: 48,
    stageImage: "/images/games/stage-stadium.jpg",
    coverFrom: "#7F1D1D",
    coverTo: "#F59E0B",
    fallbackChords: [
      [45, 52, 57], // Am
      [40, 47, 52], // E
      [45, 52, 57], // Am
      [48, 55, 60], // C
    ],
    notes: buildChart(
      [
        [0, 76], [0.5, 75], [1, 76], [1.5, 75], [2, 76], [2.5, 71], [3, 74], [3.5, 72],
        [4, 69, 1.5], [6, 60], [6.5, 64], [7, 69],
        [8, 71, 1.5], [10, 64], [10.5, 68], [11, 71],
        [12, 72, 2], [14.5, 64], [15, 76], [15.5, 75],
      ],
      3,
      16,
    ),
  },
  {
    id: "canon-rock",
    title: "CANON ROCK",
    artist: "Pachelbel · Arena",
    genre: "PROGRESIVO",
    bpm: 122,
    crownsRequired: 2,
    dropBeat: 16,
    totalBeats: 48,
    stageImage: "/images/games/stage-stadium.jpg",
    coverFrom: "#0E7490",
    coverTo: "#EA580C",
    fallbackChords: [
      [48, 55, 60], // C
      [43, 50, 55], // G
      [45, 52, 57], // Am
      [41, 48, 53], // F
    ],
    notes: buildChart(
      [
        [0, 76], [1, 74], [2, 72], [3, 71],
        [4, 69], [5, 67], [6, 69], [7, 71],
        [8, 72], [8.5, 76], [9, 79], [10, 76, 1.5],
        [12, 74], [12.5, 71], [13, 74], [14, 79, 1.5],
      ],
      3,
      16,
    ),
  },
  {
    id: "aventura-pirata",
    title: "AVENTURA PIRATA",
    artist: "Cinema Live",
    genre: "CINE · ACCIÓN",
    bpm: 132,
    crownsRequired: 3,
    dropBeat: 16,
    totalBeats: 48,
    stageImage: "/images/games/stage-stadium.jpg",
    coverFrom: "#78350F",
    coverTo: "#FACC15",
    fallbackChords: [
      [38, 45, 50], // Dm
      [46, 53, 58], // Bb
      [41, 48, 53], // F
      [45, 52, 57], // A
    ],
    notes: buildChart(
      [
        [0, 62], [0.5, 65], [1, 67], [2, 67], [2.5, 69], [3, 70],
        [4, 70], [4.5, 72], [5, 69], [6, 69, 1.25], [7.5, 67],
        [8, 65], [8.5, 67], [9, 62, 1.5], [11, 65],
        [12, 67], [12.5, 70], [13, 72], [14, 74, 1.5],
      ],
      3,
      16,
    ),
  },
];
