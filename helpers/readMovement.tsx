// On-device pose reading (from Form Coach helpers/mediapipe). MediaPipe Tasks Vision
// loads from a CDN at runtime; the clip itself never leaves the browser.
import { MAX_FRAMES, type Pose, validatePose } from "./corePose";
import { loadCdnModule } from "./loadCdnModule";

const visionBase = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32";
const poseModel =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const wholeBody = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
export const UNREADABLE = "unreadable";

type Landmark = { x: number; y: number; z: number; visibility: number };
type Landmarker = { detectForVideo(video: HTMLVideoElement, time: number): { landmarks: Landmark[][] }; close(): void };
type Vision = {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
  PoseLandmarker: { createFromOptions(files: unknown, options: object): Promise<Landmarker> };
};

function videoEvent(video: HTMLVideoElement, event: "loadeddata" | "seeked", start: () => void) {
  return new Promise<void>((resolve, reject) => {
    function cleanup() {
      clearTimeout(timer);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", failed);
    }
    function ready() {
      cleanup();
      resolve();
    }
    function failed() {
      cleanup();
      reject(new Error("decode"));
    }
    const timer = setTimeout(failed, 10_000);
    video.addEventListener(event, ready, { once: true });
    video.addEventListener("error", failed, { once: true });
    start();
  });
}

/** Reads a clip into 33-landmark frames. Throws Error("type" | "duration" | "decode" | "unreadable"). */
export async function readMovement(
  file: Blob,
  progress: (percent: number) => void,
  onAspectRatio?: (aspectRatio: number) => void,
): Promise<Pose> {
  const name = (file as File).name ?? "";
  if (!file.type.startsWith("video/") && !/\.(mp4|mov|webm|m4v|ogv)$/i.test(name)) {
    throw new Error("type");
  }
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const objectUrl = URL.createObjectURL(file);
  let landmarker: Landmarker | undefined;
  try {
    await videoEvent(video, "loadeddata", () => {
      video.src = objectUrl;
    });
    onAspectRatio?.(video.videoWidth / video.videoHeight);
    let duration = video.duration;
    if (!Number.isFinite(duration)) {
      // MediaRecorder webm files report Infinity until the browser seeks to the end.
      await videoEvent(video, "seeked", () => {
        video.currentTime = 1e6;
      });
      duration = video.currentTime;
      await videoEvent(video, "seeked", () => {
        video.currentTime = 0;
      });
    }
    if (!Number.isFinite(duration) || duration < 0.2 || duration > 120) throw new Error("duration");
    const { FilesetResolver, PoseLandmarker } = await loadCdnModule<Vision>(`${visionBase}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${visionBase}/wasm`);
    landmarker = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: poseModel, delegate: "CPU" },
      runningMode: "VIDEO",
      numPoses: 1,
    });
    const sampleCount = Math.max(3, Math.min(MAX_FRAMES, Math.ceil(duration * 12)));
    const fps = sampleCount / duration;
    const frames: Pose["frames"] = [];
    for (let index = 0; index < sampleCount; index++) {
      const timestamp = index / fps;
      if (index !== 0) {
        await videoEvent(video, "seeked", () => {
          video.currentTime = timestamp;
        });
      }
      const landmarks = landmarker.detectForVideo(video, timestamp * 1000).landmarks[0];
      if (!landmarks || wholeBody.some((point) => landmarks[point].visibility < 0.35)) {
        throw new Error(UNREADABLE);
      }
      frames.push(
        landmarks.map(({ x, y, z }) => ({
          x: Math.round(x * 100_000) / 100_000,
          y: Math.round(y * 100_000) / 100_000,
          z: Math.round(z * 100_000) / 100_000,
        })),
      );
      progress(Math.round(((index + 1) * 100) / sampleCount));
    }
    const pose = { fps, frames };
    validatePose(pose);
    return pose;
  } finally {
    landmarker?.close();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}