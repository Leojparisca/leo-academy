#!/usr/bin/env node
/**
 * Converts a standard Type-0 / Type-1 MIDI file exported from REAPER or any DAW
 * into a 4-lane Beatstar BeatNote[] JSON array with automatic Hold Notes.
 *
 * Usage:
 *   node scripts/midi-to-chart.mjs public/audio/tracks/mi-tema.mid
 */

import fs from "node:fs";

const midiPath = process.argv[2];
if (!midiPath) {
  console.error("Usage: node scripts/midi-to-chart.mjs <path-to-file.mid>");
  process.exit(1);
}

const buf = fs.readFileSync(midiPath);
let pos = 0;

function readU32() {
  const v = buf.readUInt32BE(pos);
  pos += 4;
  return v;
}
function readU16() {
  const v = buf.readUInt16BE(pos);
  pos += 2;
  return v;
}
function readVarLen() {
  let val = 0;
  while (pos < buf.length) {
    const b = buf[pos++];
    val = (val << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return val;
}

if (buf.subarray(0, 4).toString("ascii") !== "MThd") {
  console.error("Not a valid MIDI file.");
  process.exit(1);
}
pos = 4;
const headerLen = readU32();
readU16(); // format
const trackCount = readU16();
const ticksPerBeat = readU16();
pos = 8 + headerLen;

const rawNotes = [];

for (let t = 0; t < trackCount && pos < buf.length; t += 1) {
  const tag = buf.subarray(pos, pos + 4).toString("ascii");
  pos += 4;
  const len = readU32();
  const end = pos + len;
  if (tag !== "MTrk") {
    pos = end;
    continue;
  }

  let tick = 0;
  let runningStatus = 0;
  const active = new Map();

  while (pos < end) {
    tick += readVarLen();
    let status = buf[pos];
    if (status < 0x80) {
      status = runningStatus;
    } else {
      pos += 1;
      if (status < 0xf0) runningStatus = status;
    }

    const type = status & 0xf0;
    if (type === 0x90 || type === 0x80) {
      const note = buf[pos++];
      const vel = buf[pos++];
      if (type === 0x90 && vel > 0) {
        active.set(note, tick);
      } else if (active.has(note)) {
        const startTick = active.get(note);
        active.delete(note);
        rawNotes.push({
          beat: Math.round((startTick / ticksPerBeat) * 100) / 100,
          duration: Math.round(((tick - startTick) / ticksPerBeat) * 100) / 100,
          midi: note,
        });
      }
    } else if (type === 0xa0 || type === 0xb0 || type === 0xe0) {
      pos += 2;
    } else if (type === 0xc0 || type === 0xd0) {
      pos += 1;
    } else if (status === 0xff) {
      pos += 1; // meta type
      const mlen = readVarLen();
      pos += mlen;
    } else if (status === 0xf0 || status === 0xf7) {
      const slen = readVarLen();
      pos += slen;
    }
  }
  pos = end;
}

rawNotes.sort((a, b) => a.beat - b.beat || a.midi - b.midi);

// Deduplicate simultaneous chord notes (keep highest melody note per beat slot)
const deduped = [];
for (const n of rawNotes) {
  const last = deduped[deduped.length - 1];
  if (last && Math.abs(last.beat - n.beat) < 0.12) {
    if (n.midi > last.midi) deduped[deduped.length - 1] = n;
  } else {
    deduped.push(n);
  }
}

let prevLane = 1;
let prevMidi = deduped[0]?.midi ?? 64;
const chart = deduped.map((n, idx) => {
  let lane = 1;
  if (idx > 0) {
    if (n.midi === prevMidi) lane = (prevLane + 1) % 4;
    else if (n.midi > prevMidi) {
      const up = Math.min(3, prevLane + (n.midi - prevMidi >= 4 ? 2 : 1));
      lane = up === prevLane ? (prevLane + 1) % 4 : up;
    } else {
      const down = Math.max(0, prevLane - (prevMidi - n.midi >= 4 ? 2 : 1));
      lane = down === prevLane ? (prevLane + 3) % 4 : down;
    }
  }
  prevLane = lane;
  prevMidi = n.midi;
  const out = { beat: n.beat, lane, midi: n.midi };
  if (n.duration >= 0.75) out.duration = Math.min(3, n.duration);
  return out;
});

console.log(JSON.stringify(chart, null, 2));
