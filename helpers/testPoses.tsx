// Test-only: synthetic MediaPipe-style poses (33 landmarks per frame).
import type { Point, Pose } from "./corePose";

/** One frame of a simple upright figure. armReach extends the right arm, wristLift raises both wrists. */
export function poseFrame(armReach: number, sway = 0, wristLift = 0): Point[] {
  const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.15, z: 0 }));
  const set = (index: number, x: number, y: number) => (points[index] = { x: x + sway, y, z: 0 });
  set(0, 0.5, 0.15);
  set(11, 0.42, 0.3);
  set(12, 0.58, 0.3);
  set(13, 0.38, 0.42);
  set(14, 0.62 + armReach * 0.5, 0.42 - armReach * 0.1);
  set(15, 0.37, 0.54 - wristLift);
  set(16, 0.64 + armReach, 0.5 - armReach * 0.2 - wristLift);
  set(23, 0.45, 0.6);
  set(24, 0.55, 0.6);
  set(25, 0.44, 0.75);
  set(26, 0.56, 0.75);
  set(27, 0.43, 0.9);
  set(28, 0.57, 0.9);
  return points;
}

/** A pose of `count` frames; build(t) gets t in 0..1 across the clip. */
export function buildPose(build: (t: number) => Point[], count = 12): Pose {
  return { fps: 12, frames: Array.from({ length: count }, (_, i) => build(i / (count - 1))) };
}

/** The same pose moved and scaled, to show scoring ignores where and how big the body is. */
export function transformPose(pose: Pose, scale: number, dx: number, dy: number): Pose {
  return {
    fps: pose.fps,
    frames: pose.frames.map((frame) => frame.map((p) => ({ x: p.x * scale + dx, y: p.y * scale + dy, z: p.z * scale }))),
  };
}
