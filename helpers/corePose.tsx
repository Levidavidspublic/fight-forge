// Pose comparison core, copied from Form Coach (helpers/corePose) and extended
// with a full per-segment report so Fight Forge can build its breakdown.
export type Point = { x: number; y: number; z: number };
export type Pose = { fps: number; frames: Point[][] };
export type SegmentError = { segment: string; degrees: number };

export const MAX_FRAMES = 240;
export const SEGMENTS = [
  ["Left upper arm", 11, 13],
  ["Right upper arm", 12, 14],
  ["Left forearm", 13, 15],
  ["Right forearm", 14, 16],
  ["Left thigh", 23, 25],
  ["Right thigh", 24, 26],
  ["Left shin", 25, 27],
  ["Right shin", 26, 28],
  ["Shoulders", 11, 12],
  ["Hips", 23, 24],
  ["Torso", 33, 34],
  ["Head", 34, 0],
] as const;

const difference = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (point: Point, factor: number): Point => ({ x: point.x * factor, y: point.y * factor, z: point.z * factor });
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
const length = (point: Point) => Math.hypot(point.x, point.y, point.z);

function normalize(frame: Point[]) {
  const hips = midpoint(frame[23], frame[24]);
  const shoulders = midpoint(frame[11], frame[12]);
  const torso = length(difference(shoulders, hips));
  if (torso < 0.0001) throw new Error("The torso was unreadable.");
  const points = [...frame, hips, shoulders].map((point) => scale(difference(point, hips), 1 / torso));
  return SEGMENTS.map(([, from, to]) => {
    const vector = difference(points[to], points[from]);
    const magnitude = length(vector);
    if (magnitude < 0.0001) throw new Error("A body segment was unreadable.");
    return scale(vector, 1 / magnitude);
  });
}

export function validatePose(pose: Pose) {
  if (
    !Number.isFinite(pose.fps) ||
    pose.fps <= 0 ||
    pose.fps > 120 ||
    pose.frames.length < 3 ||
    pose.frames.length > MAX_FRAMES ||
    pose.frames.some(
      (frame) =>
        frame.length !== 33 ||
        frame.some((point) => [point.x, point.y, point.z].some((value) => !Number.isFinite(value) || Math.abs(value) > 100)),
    )
  ) {
    throw new Error("Expected 3–240 frames with 33 numeric landmarks per frame.");
  }
  return pose.frames.map(normalize);
}

function angle(a: Point, b: Point) {
  return Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)));
}

function resample(frames: Point[][], size: number) {
  return Array.from({ length: size }, (_, index) => {
    const position = (index * (frames.length - 1)) / (size - 1);
    const previous = Math.floor(position);
    const fraction = position - previous;
    return frames[previous].map((point, segment) => {
      const next = frames[Math.min(previous + 1, frames.length - 1)][segment];
      const blended = difference(scale(point, 1 - fraction), scale(next, -fraction));
      const magnitude = length(blended);
      return magnitude < 0.0001 ? point : scale(blended, 1 / magnitude);
    });
  });
}

/** Full comparison: Form Coach's score plus every segment's mean error and the rhythm error. */
export function analysePoses(attempt: Pose, reference: Pose) {
  const size = Math.max(attempt.frames.length, reference.frames.length);
  const actual = resample(validatePose(attempt), size);
  const expected = resample(validatePose(reference), size);
  const maxLag = Math.min(2, Math.floor((size - 1) / 2));
  const alignments = Array.from({ length: 2 * maxLag + 1 }, (_, index) => {
    const lag = index - maxLag;
    const start = Math.max(0, -lag);
    const end = Math.min(size, size - lag);
    const errors = SEGMENTS.map(() => 0);
    let timing = 0;
    for (let frame = start; frame < end; frame++) {
      for (let segment = 0; segment < SEGMENTS.length; segment++) {
        const a = actual[frame][segment];
        const b = expected[frame + lag][segment];
        errors[segment] += angle(a, b);
        if (frame > start) {
          timing += Math.abs(angle(a, actual[frame - 1][segment]) - angle(b, expected[frame + lag - 1][segment]));
        }
      }
    }
    const samples = end - start;
    const posture = errors.reduce((sum, value) => sum + value, 0) / (samples * SEGMENTS.length);
    const movement = timing / ((samples - 1) * SEGMENTS.length);
    return {
      cost: (posture + movement) / (2 * Math.PI) + Math.abs(lag) * 0.005,
      movementDegrees: (movement * 180) / Math.PI,
      segments: errors.map((error, segmentIndex) => ({
        segment: SEGMENTS[segmentIndex][0] as string,
        degrees: Math.round(((error / samples) * 180) / Math.PI),
      })),
    };
  }).sort((a, b) => a.cost - b.cost);
  const best = alignments[0];
  return {
    score: Math.round(Math.max(0, 1 - best.cost) * 100),
    segments: best.segments as SegmentError[],
    movementDegrees: best.movementDegrees,
  };
}

/** Form Coach's original output: score and the three segments furthest from the reference. */
export function comparePoses(attempt: Pose, reference: Pose) {
  const { score, segments } = analysePoses(attempt, reference);
  return { score, segments: [...segments].sort((a, b) => b.degrees - a.degrees).slice(0, 3) };
}