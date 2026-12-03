import { z } from "zod";

// Body points only (33 MediaPipe landmarks per frame). Never video.
export const poseSchema = z.object({
  fps: z.number().positive().max(120),
  frames: z
    .array(z.array(z.object({ x: z.number(), y: z.number(), z: z.number() })).length(33))
    .min(3)
    .max(240),
});