import type { Point } from "./corePose";
import { summarizeStudyMotion } from "./studyMotion";

function frame(lean: number): Point[] {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  points[11] = { x: 0.4 + lean, y: 0.3, z: 0 };
  points[12] = { x: 0.6 + lean, y: 0.3, z: 0 };
  points[27] = { x: 0.35, y: 0.8, z: 0 };
  points[28] = { x: 0.65, y: 0.8, z: 0 };
  return points;
}

describe("Study motion measurements", () => {
  it("returns bounded image-plane measurements without any body points", () => {
    const upright = frame(0);
    const tilted = frame(0.1);
    expect(summarizeStudyMotion({ fps: 12, frames: [upright, tilted, tilted] }, 2)).toEqual({
      durationSeconds: 0.25,
      medianTorsoLeanDegrees: 45,
      maxTorsoLeanDegrees: 45,
      medianFootSeparationPerShoulderWidth: 1.5,
    });
  });

  it("rejects ambiguous shoulder readings", () => {
    const edgeOn = frame(0);
    edgeOn[12] = edgeOn[11];
    expect(() => summarizeStudyMotion({ fps: 12, frames: [edgeOn, edgeOn, edgeOn] }, 1))
      .toThrowError("unreadable");
  });
});
