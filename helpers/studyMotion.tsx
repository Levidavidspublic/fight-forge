import type { Pose } from "./corePose";
import { motionSchema } from "./studySchema";

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Approximate image-plane measurements. No frames, landmarks or identity data leave the device. */
export function summarizeStudyMotion(pose: Pose, aspectRatio: number) {
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) throw new Error("unreadable");
  const lean: number[] = [];
  const separation: number[] = [];
  for (const frame of pose.frames) {
    const leftShoulder = frame[11];
    const rightShoulder = frame[12];
    const shoulderWidth = Math.abs(leftShoulder.x - rightShoulder.x);
    if (shoulderWidth < 0.02) continue;
    const dx = (leftShoulder.x + rightShoulder.x - frame[23].x - frame[24].x) / 2;
    const dy = (leftShoulder.y + rightShoulder.y - frame[23].y - frame[24].y) / 2;
    lean.push(Math.atan2(Math.abs(dx) * aspectRatio, Math.abs(dy)) * 180 / Math.PI);
    separation.push(Math.abs(frame[27].x - frame[28].x) / shoulderWidth);
  }

  if (lean.length < Math.max(3, pose.frames.length / 2)) throw new Error("unreadable");

  const round = (value: number) => Math.round(value * 100) / 100;
  const result = motionSchema.safeParse({
    durationSeconds: round(pose.frames.length / pose.fps),
    medianTorsoLeanDegrees: round(median(lean)),
    maxTorsoLeanDegrees: round(Math.max(...lean)),
    medianFootSeparationPerShoulderWidth: round(median(separation)),
  });
  if (!result.success) throw new Error("unreadable");
  return result.data;
}
