import React from "react";
import type { GlyphName } from "../helpers/techniqueLibrary";
import styles from "./TechniqueGlyph.module.css";

type P = [number, number];
type Figure = { head: P; sh: P; hip: P; lE: P; lH: P; rE: P; rH: P; lK: P; lF: P; rK: P; rF: P };

const base: Figure = {
  head: [30, 12], sh: [30, 20], hip: [30, 36],
  lE: [24, 25], lH: [26, 17], rE: [36, 26], rH: [34, 18],
  lK: [24, 47], lF: [20, 60], rK: [36, 47], rF: [40, 60],
};

const FIGURES: Record<GlyphName, Figure> = {
  stance: base,
  jab: { ...base, lE: [39, 20], lH: [50, 19] },
  cross: { ...base, hip: [31, 36], rE: [41, 21], rH: [52, 20], rK: [37, 47], rF: [43, 60] },
  hook: { ...base, lE: [40, 18], lH: [45, 25] },
  uppercut: { ...base, hip: [30, 38], rE: [37, 30], rH: [39, 17], lK: [23, 49], rK: [37, 49] },
  frontKick: { ...base, rK: [42, 34], rF: [55, 31], lK: [28, 48], lF: [26, 60] },
  roundKick: { ...base, head: [24, 14], sh: [26, 22], rK: [44, 31], rF: [57, 25], lK: [29, 48], lF: [27, 60] },
  knee: { ...base, lE: [32, 26], lH: [36, 30], rE: [38, 25], rH: [38, 30], rK: [41, 30], rF: [35, 44] },
  elbow: { ...base, rE: [45, 20], rH: [37, 17] },
  slip: { ...base, head: [22, 16], sh: [25, 23], hip: [30, 38], lE: [19, 28], lH: [21, 20], rE: [31, 29], rH: [29, 21] },
  sprawl: {
    head: [14, 44], sh: [22, 46], hip: [40, 50], lE: [16, 51], lH: [12, 57], rE: [25, 53], rH: [21, 58],
    lK: [50, 54], lF: [60, 57], rK: [50, 57], rF: [60, 60],
  },
  shot: {
    head: [37, 29], sh: [32, 34], hip: [20, 41], lE: [40, 38], lH: [47, 42], rE: [36, 41], rH: [43, 47],
    lK: [34, 58], lF: [27, 60], rK: [14, 51], rF: [6, 60],
  },
  shrimp: {
    head: [12, 52], sh: [20, 52], hip: [36, 54], lE: [22, 46], lH: [16, 42], rE: [26, 48], rH: [20, 44],
    lK: [44, 46], lF: [50, 56], rK: [46, 56], rF: [56, 58],
  },
  bridge: {
    head: [10, 57], sh: [18, 55], hip: [34, 40], lE: [14, 50], lH: [18, 44], rE: [21, 50], rH: [25, 44],
    lK: [44, 44], lF: [46, 60], rK: [47, 46], rF: [51, 60],
  },
  standUp: {
    head: [22, 26], sh: [24, 34], hip: [28, 48], lE: [17, 43], lH: [12, 57], rE: [31, 30], rH: [28, 22],
    lK: [37, 52], lF: [43, 60], rK: [22, 56], rF: [31, 60],
  },
};

export const TechniqueGlyph: React.FC<{ name: GlyphName; className?: string }> = ({ name, className }) => {
  const f = FIGURES[name];
  const line = (...points: P[]) => points.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <svg className={`${styles.glyph} ${className ?? ""}`} viewBox="0 0 64 64" aria-hidden="true">
      <line className={styles.ground} x1="2" y1="61" x2="62" y2="61" />
      <g className={styles.body}>
        <polyline points={line(f.sh, f.hip)} />
        <polyline points={line(f.sh, f.lE, f.lH)} />
        <polyline points={line(f.sh, f.rE, f.rH)} />
        <polyline points={line(f.hip, f.lK, f.lF)} />
        <polyline points={line(f.hip, f.rK, f.rF)} />
        <circle cx={f.head[0]} cy={f.head[1]} r="4.6" />
      </g>
    </svg>
  );
};