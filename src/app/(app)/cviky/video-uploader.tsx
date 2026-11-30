"use client";

import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { VIDEO_CONTENT_TYPES, isVideoContentType, videoSizeError, videoUploadPath } from "@/lib/exercises/video";
import { attachVideoAction, removeVideoAction } from "./actions";

type Props = { userId: string; exerciseId: string; hasVideo: boolean };

export function VideoUploader({ userId, exerciseId, hasVideo }: Props) {
  const router = useRouter();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [removing, startRemoving] = useTransition();
  const busy = progress !== null || removing;

  const onFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!isVideoContentType(file.type)) {
      setError("Podporované sú videá MP4, WebM a MOV.");
      return;
    }
    const sizeError = videoSizeError(file.size);
    if (sizeError) {
      setError(sizeError);
      return;
    }
    setProgress(0);
    try {
      const blob = await upload(videoUploadPath(userId, exerciseId, file.type), file, {
        access: "private",
        handleUploadUrl: "/api/cviky/video-upload",
        clientPayload: exerciseId,
        contentType: file.type,
        multipart: file.size > 20 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
      });
      const result = await attachVideoAction(exerciseId, blob.pathname);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setVersion((value) => value + 1);
      router.refresh();
    } catch (uploadError) {
      console.error("Video upload failed:", uploadError);
      setError("Video sa nepodarilo nahrať. Skúste to znova.");
    } finally {
      setProgress(null);
    }
  };

  const onRemove = () => {
    if (!window.confirm("Naozaj odstrániť video z tohto cviku?")) return;
    setError(null);
    startRemoving(async () => {
      const result = await removeVideoAction(exerciseId);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  };

  return (
    <section className="card mt-6 flex flex-col gap-4 p-5">
      <div>
        <h2 className="text-lg font-semibold">Vlastné video</h2>
        <p className="text-sm text-slate-500">
          MP4, WebM alebo MOV do 200 MB. Video uvidíte len vy, nikto iný k nemu nemá prístup.
        </p>
      </div>

      {hasVideo && (
        <video
          key={version}
          src={`/api/cviky/${exerciseId}/video?v=${version}`}
          controls
          preload="metadata"
          playsInline
          className="max-h-96 w-full rounded-lg bg-black"
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className={`btn-secondary cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {hasVideo ? "Nahradiť video" : "Nahrať video"}
          <input
            type="file"
            accept={VIDEO_CONTENT_TYPES.join(",")}
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              void onFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {hasVideo && (
          <button type="button" onClick={onRemove} disabled={busy} className="btn-secondary text-red-700">
            {removing ? "Odstraňujem…" : "Odstrániť video"}
          </button>
        )}
      </div>

      {progress !== null && (
        <div role="status" aria-live="polite" className="flex items-center gap-3 text-sm text-slate-600">
          <progress value={progress} max={100} className="h-2 w-full max-w-xs accent-teal-700" />
          Nahrávam… {progress} %
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
