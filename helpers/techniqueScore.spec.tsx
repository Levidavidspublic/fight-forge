import type { Point, Pose } from "./corePose";
import { comparePoses, validatePose } from "./corePose";
import { scoreTechnique, guardShare } from "./techniqueScore";

function frame(armReach: number, sway = 0, wristLift = 0): Point[] {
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

function pose(build: (t: number) => Point[], count = 12): Pose {
  return { fps: 12, frames: Array.from({ length: count }, (_, i) => build(i / (count - 1))) };
}

describe("techniqueScore", () => {
  const reference = pose((t) => frame(t * 0.2, 0, 0.3));

  it("scores an identical attempt at or near 100", () => {
    const result = scoreTechnique(reference, reference);
    expect(result.score).toBeGreaterThanOrEqual(99);
    expect(result.breakdown.balance).toBeGreaterThanOrEqual(99);
    expect(result.breakdown.extension).toBeGreaterThanOrEqual(99);
    expect(result.breakdown.guard).toBe(100);
  });

  it("marks extension weakest when the striking arm stays short", () => {
    const short = pose(() => frame(-0.15, 0, 0.3));
    const result = scoreTechnique(short, reference);
    expect(result.weakest).toBe("extension");
    expect(result.breakdown.extension).toBeLessThan(result.breakdown.balance);
    expect(result.score).toBeLessThan(100);
  });

  it("lowers guard when both hands drop", () => {
    const dropped = pose((t) => frame(t * 0.2, 0, -0.2));
    expect(guardShare(dropped)).toBeLessThan(guardShare(reference));
    expect(scoreTechnique(dropped, reference).breakdown.guard).toBeLessThan(100);
  });

  it("keeps Form Coach's comparePoses contract (score + top three segments)", () => {
    const result = comparePoses(reference, reference);
    expect(result.segments.length).toBe(3);
    expect(result.score).toBeGreaterThanOrEqual(99);
  });

  it("rejects malformed poses", () => {
    expect(() => validatePose({ fps: 12, frames: [frame(0)] })).toThrow();
  });
});