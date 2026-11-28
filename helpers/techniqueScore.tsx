import { analysePoses, type Pose, type SegmentError } from "./corePose";

export type BreakdownKey = "balance" | "timing" | "extension" | "guard";
export const BREAKDOWN_KEYS: BreakdownKey[] = ["balance", "timing", "extension", "guard"];

export type TechniqueScore = {
  score: number;
  breakdown: Record<BreakdownKey, number>;
  weakest: BreakdownKey;
  segments: SegmentError[];
};

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const LEGS = ["Left thigh", "Right thigh", "Left shin", "Right shin", "Hips", "Torso"];
const ARMS = ["Left upper arm", "Right upper arm", "Left forearm", "Right forearm"];

function meanDegrees(segments: SegmentError[], names: string[]) {
  const picked = segments.filter((row) => names.includes(row.segment));
  return picked.reduce((sum, row) => sum + row.degrees, 0) / Math.max(1, picked.length);
}

/** Share of frames where at least one wrist is held at or above upper-chest height. */
export function guardShare(pose: Pose) {
  let up = 0;
  for (const frame of pose.frames) {
    const shoulderY = (frame[11].y + frame[12].y) / 2;
    const hipY = (frame[23].y + frame[24].y) / 2;
    const line = shoulderY + (hipY - shoulderY) * 0.25; // image y grows downward
    if (frame[15].y <= line || frame[16].y <= line) up++;
  }
  return up / Math.max(1, pose.frames.length);
}

/**
 * Competitor score. Overall = Form Coach's pose score. Breakdown (EXTRAPOLATED weights):
 * balance = legs, hips and torso vs reference; extension = arms vs reference;
 * timing = rhythm of change frame to frame vs reference; guard = how often a hand
 * stays up, relative to how often it does in the reference.
 */
export function scoreTechnique(attempt: Pose, reference: Pose): TechniqueScore {
  const analysis = analysePoses(attempt, reference);
  const attemptGuard = guardShare(attempt);
  const referenceGuard = guardShare(reference);
  const breakdown: Record<BreakdownKey, number> = {
    balance: clamp(100 - meanDegrees(analysis.segments, LEGS) * 1.4),
    timing: clamp(100 - analysis.movementDegrees * 6),
    extension: clamp(100 - meanDegrees(analysis.segments, ARMS) * 1.4),
    guard: clamp(100 * Math.min(1, (attemptGuard + 0.05) / (referenceGuard + 0.05))),
  };
  const weakest = BREAKDOWN_KEYS.reduce((low, key) => (breakdown[key] < breakdown[low] ? key : low), BREAKDOWN_KEYS[0]);
  return {
    score: analysis.score,
    breakdown,
    weakest,
    segments: [...analysis.segments].sort((a, b) => b.degrees - a.degrees).slice(0, 3),
  };
}