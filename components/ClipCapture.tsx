import React, { useEffect, useRef, useState } from "react";
import { Camera, Upload, Square } from "lucide-react";
import { Button } from "./Button";
import { useI18n } from "../helpers/i18n";
import styles from "./ClipCapture.module.css";

type Props = {
  onClip: (clip: Blob) => void;
  disabled?: boolean;
  /** The step's main action is red; a secondary step uses outline buttons. */
  primary?: boolean;
  className?: string;
};

// Records with the device camera (MediaRecorder) or takes a chosen file.
// The clip stays in memory in this browser tab and is never uploaded.
export const ClipCapture: React.FC<Props> = ({ onClip, disabled, primary = true, className }) => {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [camera, setCamera] = useState<"off" | "ready" | "recording">("off");
  const [error, setError] = useState<string | null>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCamera("off");
  };
  useEffect(() => stopStream, []);

  const openCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setCamera("ready");
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setError(t.errors.camera);
      stopStream();
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setError(t.errors.camera);
      return;
    }
    const type = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    recorder.onstop = () => {
      const clip = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
      stopStream();
      if (clip.size > 0) onClip(clip);
    };
    recorderRef.current = recorder;
    recorder.start();
    setCamera("recording");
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
          <Button variant={primary ? "primary" : "outline"} size="lg" onClick={openCamera} disabled={disabled}>
            <Camera aria-hidden="true" /> {t.record}
          </Button>
          <Button variant="outline" size="lg" onClick={() => fileRef.current?.click()} disabled={disabled}>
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
              <Button variant="secondary" size="lg" onClick={() => recorderRef.current?.stop()}>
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