import React, { useEffect, useRef, useState } from "react";
import { Camera, Upload, Square } from "lucide-react";
import { Button } from "./Button";
import { useI18n } from "../helpers/i18n";
import styles from "./ClipCapture.module.css";

type Props = {
  onClip: (clip: Blob) => void;
  disabled?: boolean;
  mode?: "clip" | "class";
  /** The step's main action is red; a secondary step uses outline buttons. */
  primary?: boolean;
  className?: string;
};

// Records with the device camera (MediaRecorder) or takes a chosen file.
// The caller receives a local Blob. This component sends no video over the network.
export const ClipCapture: React.FC<Props> = ({ onClip, disabled, mode = "clip", primary = true, className }) => {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const cameraRequest = useRef(0);
  const [opening, setOpening] = useState(false);
  const [camera, setCamera] = useState<"off" | "ready" | "recording">("off");
  const [error, setError] = useState<string | null>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCamera("off");
  };
  useEffect(() => () => {
    cameraRequest.current++;
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const openCamera = async () => {
    setError(null);
    setOpening(true);
    const request = ++cameraRequest.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: mode === "class",
      });
      if (request !== cameraRequest.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setCamera("ready");
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      if (request === cameraRequest.current) {
        setError(t.errors.camera);
        stopStream();
      }
    } finally {
      if (request === cameraRequest.current) setOpening(false);
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setError(t.errors.camera);
      return;
    }
    try {
      const type = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onstop = () => {
        recorderRef.current = null;
        const clip = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
        stopStream();
        if (clip.size > 0) onClip(clip);
        else setError(t.errors.camera);
      };
      recorder.onerror = () => {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorderRef.current = null;
        stopStream();
        setError(t.errors.camera);
      };
      recorder.start();
      recorderRef.current = recorder;
      setCamera("recording");
    } catch {
      setError(t.errors.camera);
      stopStream();
    }
  };

  const cancelCamera = () => {
    const recorder = recorderRef.current;
    if (recorder && camera === "recording") {
      recorder.ondataavailable = null;
      recorder.onstop = () => {
        recorderRef.current = null;
        stopStream();
      };
      if (recorder.state !== "inactive") recorder.stop();
      else stopStream();
      return;
    }
    stopStream();
  };

  return (
    <div className={`${styles.capture} ${className ?? ""}`}>
      {camera === "off" ? (
        <div className={styles.actions}>
          <Button variant={primary ? "primary" : "outline"} size="lg" onClick={openCamera} disabled={disabled || opening}>
            <Camera aria-hidden="true" /> {t.record}
          </Button>
          {mode === "clip" && (
            <>
              <Button variant="outline" size="lg" onClick={() => fileRef.current?.click()} disabled={disabled || opening}>
                <Upload aria-hidden="true" /> {t.upload}
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="video/*"
                className={styles.hiddenInput}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) onClip(file);
                }}
              />
            </>
          )}
        </div>
      ) : (
        <div className={styles.camera}>
          <video ref={videoRef} className={styles.video} muted playsInline aria-label={t.cameraTitle} />
          <div className={styles.actions}>
            {camera === "ready" ? (
              <Button variant="primary" size="lg" onClick={startRecording}>
                <span className={styles.dot} aria-hidden="true" /> {t.startRec}
              </Button>
            ) : (
              <Button variant="secondary" size="lg" onClick={() => {
                const recorder = recorderRef.current;
                if (recorder?.state === "recording") recorder.stop();
              }}>
                <Square aria-hidden="true" /> {t.stopRec}
              </Button>
            )}
            <Button variant="ghost" size="lg" onClick={cancelCamera}>
              {t.cancel}
            </Button>
          </div>
        </div>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
};