"use client";

import { BassClef, TrebleClef } from "@/components/studio/clefs";
import { diatonicIndex, midiToPc } from "@/lib/harmony";

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

/**
 * Clean 5-line staff renderer supporting both Treble (G) and Bass (F) clefs.
 * Bottom line (y=96) is E4 (diatonic index 30) in treble and G2 (index 18) in bass.
 */
export function StaffNoteSvg({
  midi,
  clef = "treble",
}: {
  midi: number;
  clef?: "treble" | "bass";
}) {
  const baseIndex = clef === "bass" ? 18 : 30;
  const noteY = 96 - (diatonicIndex(midi) - baseIndex) * 8;
  const stemDown = noteY <= 64;
  const sharp = BLACK_PCS.has(midiToPc(midi));

  const ledgers: number[] = [];
  for (let y = 112; y <= noteY; y += 16) ledgers.push(y);
  for (let y = 16; y >= noteY; y -= 16) ledgers.push(y);

  return (
    <div className="flex justify-center rounded-2xl border border-[#E2E8F0] bg-[#FAFBFD] py-3">
      <svg
        viewBox="0 0 260 136"
        className="h-[120px] w-[240px] text-[#0F172A]"
        role="img"
        aria-label={
          clef === "bass"
            ? "Pentagrama en clave de fa"
            : "Pentagrama en clave de sol"
        }
      >
        {[32, 48, 64, 80, 96].map((y) => (
          <line
            key={y}
            x1="18"
            y1={y}
            x2="242"
            y2={y}
            stroke="#94A3B8"
            strokeWidth="1.5"
          />
        ))}

        {clef === "bass" ? (
          <BassClef x={26} lineY={48} height={50} active />
        ) : (
          <TrebleClef x={26} lineY={80} height={68} active />
        )}

        {ledgers.map((y) => (
          <line
            key={y}
            x1="126"
            y1={y}
            x2="168"
            y2={y}
            stroke="#0F172A"
            strokeWidth="2"
          />
        ))}

        {sharp && (
          <text
            x="118"
            y={noteY + 6}
            fontSize="20"
            fill="#2563EB"
            fontFamily="serif"
            aria-hidden
          >
            ♯
          </text>
        )}

        <ellipse
          cx="147"
          cy={noteY}
          rx="10"
          ry="7.5"
          transform={`rotate(-16 147 ${noteY})`}
          fill="#2563EB"
        />
        <line
          x1={stemDown ? 138 : 156}
          y1={noteY}
          x2={stemDown ? 138 : 156}
          y2={stemDown ? noteY + 38 : noteY - 38}
          stroke="#2563EB"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
