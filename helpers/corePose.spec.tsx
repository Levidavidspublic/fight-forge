import { MAX_FRAMES, SEGMENTS, analysePoses, comparePoses, validatePose, type Pose } from "./corePose";
import { poseSchema } from "./poseSchema";
import { buildPose, poseFrame, transformPose } from "./testPoses";

describe("corePose.validatePose", () => {
  const good = buildPose((t) => poseFrame(t * 0.2, 0, 0.3));

  it("returns one unit vector per body segment for every frame", () => {
    const vectors = validatePose(good);
    expect(vectors.length).toBe(good.frames.length);
    for (const frame of vectors) {
      expect(frame.length).toBe(SEGMENTS.length);
      for (const v of frame) expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 6);
    }
  });

  it("rejects an fps that is zero, negative, above 120 or not a number", () => {
    for (const fps of [0, -5, 121, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => validatePose({ ...good, fps })).toThrowError(/3–240 frames/);
    }
  });

  it("rejects fewer than 3 frames and more than the frame cap", () => {
    expect(() => validatePose({ fps: 12, frames: good.frames.slice(0, 2) })).toThrowError(/3–240 frames/);
    const tooMany: Pose = { fps: 12, frames: Array.from({ length: MAX_FRAMES + 1 }, () => poseFrame(0)) };
    expect(() => validatePose(tooMany)).toThrowError(/3–240 frames/);
    const atCap: Pose = { fps: 12, frames: Array.from({ length: MAX_FRAMES }, () => poseFrame(0)) };
    expect(validatePose(atCap).length).toBe(MAX_FRAMES);
  });

  it("rejects a frame without exactly 33 landmarks", () => {
    const short = { fps: 12, frames: [poseFrame(0), poseFrame(0), poseFrame(0).slice(0, 32)] };
    expect(() => validatePose(short)).toThrowError(/33 numeric landmarks/);
  });

  it("rejects non-finite or absurdly large coordinates", () => {
    const withValue = (value: number): Pose => {
      const frames = [poseFrame(0), poseFrame(0), poseFrame(0)];
      frames[1][5] = { x: value, y: 0.5, z: 0 };
      return { fps: 12, frames };
    };
    expect(() => validatePose(withValue(Number.NaN))).toThrowError(/33 numeric landmarks/);
    expect(() => validatePose(withValue(Number.POSITIVE_INFINITY))).toThrowError(/33 numeric landmarks/);
    expect(() => validatePose(withValue(101))).toThrowError(/33 numeric landmarks/);
    expect(() => validatePose(withValue(-101))).toThrowError(/33 numeric landmarks/);
  });

  it("reports an unreadable torso (all landmarks on one point)", () => {
    const collapsed = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    expect(() => validatePose({ fps: 12, frames: [collapsed, collapsed, collapsed] })).toThrowError("The torso was unreadable.");
  });

  it("reports an unreadable body segment (elbow exactly on the shoulder)", () => {
    const frame = poseFrame(0);
    frame[13] = { ...frame[11] };
    expect(() => validatePose({ fps: 12, frames: [frame, frame, frame] })).toThrowError("A body segment was unreadable.");
  });
});

describe("corePose.analysePoses", () => {
  const reference = buildPose((t) => poseFrame(t * 0.2, 0, 0.3));

  it("scores an identical pose at 100 with every segment on target", () => {
    const result = analysePoses(reference, reference);
    expect(result.score).toBeGreaterThanOrEqual(99);
    expect(result.segments.length).toBe(SEGMENTS.length);
    expect(result.segments.map((row) => row.segment)).toEqual(SEGMENTS.map((row) => row[0] as string));
    for (const row of result.segments) expect(row.degrees).toBe(0);
    expect(result.movementDegrees).toBeCloseTo(0, 6);
  });

  it("ignores where the body is in the picture and how large it is", () => {
    const moved = transformPose(reference, 1.7, 0.2, -0.1);
    expect(analysePoses(moved, reference).score).toBeGreaterThanOrEqual(99);
  });

  it("scores a different movement lower and names the segments that differ", () => {
    const short = buildPose(() => poseFrame(-0.15, 0, 0.3));
    const result = analysePoses(short, reference);
    expect(result.score).toBeLessThan(analysePoses(reference, reference).score);
    const worst = [...result.segments].sort((a, b) => b.degrees - a.degrees)[0];
    expect(["Right upper arm", "Right forearm"]).toContain(worst.segment);
    expect(worst.degrees).toBeGreaterThan(0);
  });

  it("never returns a score outside 0..100", () => {
    const wild = buildPose((t) => poseFrame(t * 3, t, -t));
    const { score } = analysePoses(wild, reference);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("compares clips filmed at different frame counts of the same movement", () => {
    const slow = buildPose((t) => poseFrame(t * 0.2, 0, 0.3), 30);
    expect(analysePoses(slow, reference).score).toBeGreaterThanOrEqual(90);
  });

  it("throws when either pose is malformed instead of returning a score", () => {
    const bad: Pose = { fps: 12, frames: [poseFrame(0)] };
    expect(() => analysePoses(bad, reference)).toThrowError(/3–240 frames/);
    expect(() => analysePoses(reference, bad)).toThrowError(/3–240 frames/);
  });
});

describe("corePose.comparePoses", () => {
  it("returns the score plus the three segments furthest from the reference, worst first", () => {
    const reference = buildPose((t) => poseFrame(t * 0.2, 0, 0.3));
    const attempt = buildPose(() => poseFrame(-0.15, 0, 0.3));
    const { score, segments } = comparePoses(attempt, reference);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(segments.length).toBe(3);
    expect(segments[0].degrees).toBeGreaterThanOrEqual(segments[1].degrees);
    expect(segments[1].degrees).toBeGreaterThanOrEqual(segments[2].degrees);
  });
});

describe("poseSchema (what the server accepts as a stored pose)", () => {
  const valid = buildPose((t) => poseFrame(t * 0.2));

  it("accepts a normal pose", () => {
    expect(poseSchema.safeParse(valid).success).toBeTrue();
  });

  it("rejects an fps that is zero, negative or above 120", () => {
    for (const fps of [0, -1, 121]) expect(poseSchema.safeParse({ ...valid, fps }).success).toBeFalse();
  });

  it("rejects fewer than 3 or more than 240 frames", () => {
    expect(poseSchema.safeParse({ ...valid, frames: valid.frames.slice(0, 2) }).success).toBeFalse();
    const many = Array.from({ length: 241 }, () => poseFrame(0));
    expect(poseSchema.safeParse({ fps: 12, frames: many }).success).toBeFalse();
  });

  it("rejects frames that do not have exactly 33 landmarks", () => {
    const short = { fps: 12, frames: valid.frames.map((frame) => frame.slice(0, 32)) };
    const long = { fps: 12, frames: valid.frames.map((frame) => [...frame, frame[0]]) };
    expect(poseSchema.safeParse(short).success).toBeFalse();
    expect(poseSchema.safeParse(long).success).toBeFalse();
  });

  it("rejects landmarks with a missing or non-numeric coordinate", () => {
    const missingZ = { fps: 12, frames: valid.frames.map((frame) => frame.map(({ x, y }) => ({ x, y }))) };
    const text = { fps: 12, frames: valid.frames.map((frame) => frame.map((p) => ({ ...p, x: "0.5" }))) };
    expect(poseSchema.safeParse(missingZ).success).toBeFalse();
    expect(poseSchema.safeParse(text).success).toBeFalse();
  });
});
