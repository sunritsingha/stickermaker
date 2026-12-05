"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { type Area, type Point } from "react-easy-crop";
import {
  MAX_CLIP_SECONDS,
  MAX_FILE_BYTES,
} from "./constants";
import type {
  StickerFiles,
  WorkflowStep,
} from "./types";
import { getErrorMessage } from "./utils";
import { useWhatsAppExtension } from "./hooks/use-whatsapp-extension";
import { StickerEncoder } from "./lib/sticker-encoder";
import ExtensionGuide from "./components/extension-guide";
import WorkflowNavigation from "./components/workflow-navigation";
import UploadPanel from "./components/upload-panel";
import CropCreatePanel from "./components/crop-create-panel";
import SendPanel from "./components/send-panel";

const styles = {
  page: "mx-auto w-[calc(100%-10rem)] max-w-[68rem] py-7 max-[1023px]:mx-0 max-[1023px]:ml-4 max-[1023px]:mr-16 max-[1023px]:w-auto max-[1023px]:py-5",
  hero: "mx-auto mb-8 max-w-[50rem] text-center max-[760px]:mb-6",
  eyebrow: "mb-4 inline-flex items-center gap-2 text-[0.8125rem] font-medium text-green",
  soundIcon: "text-base",
  heroTitle: "text-[clamp(2.75rem,5vw,4rem)] leading-[1.02] tracking-[-0.045em] font-medium text-balance max-[760px]:tracking-[-0.035em] max-[430px]:text-[clamp(2rem,8.5vw,2.25rem)]",
  heroAccent: "text-green",
  heroText: "mx-auto mt-6 max-w-[34rem] text-base leading-[1.7] text-muted max-[430px]:max-w-[21.25rem] max-[430px]:text-sm",
  studio: "grid min-w-0 gap-6 lg:grid-cols-2",
} as const;

export default function StickerStudio() {
  const encoderRef = useRef<StickerEncoder | null>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const cropperVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const uploadStepRef = useRef<HTMLElement>(null);
  const audioFieldRef = useRef<HTMLDivElement>(null);
  const createStepRef = useRef<HTMLElement>(null);
  const sendStepRef = useRef<HTMLElement>(null);
  const cropResetPendingRef = useRef(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [videoSeconds, setVideoSeconds] = useState(0);
  const [videoDimensions, setVideoDimensions] = useState({ width: 0, height: 0 });
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [cropInteractionActive, setCropInteractionActive] = useState(false);
  const [previewStageSize, setPreviewStageSize] = useState(288);
  const [activeStep, setActiveStep] = useState<WorkflowStep>("upload");
  const [clipStart, setClipStart] = useState(0);
  const [clipLength, setClipLength] = useState(5);
  const [files, setFiles] = useState<StickerFiles | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      encoderRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    const stage = previewStageRef.current;
    if (!stage) return;

    const observer = new ResizeObserver(([entry]) => {
      const size = Math.floor(Math.min(entry.contentRect.width, entry.contentRect.height));
      if (size > 0) setPreviewStageSize(size);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [videoUrl]);

  useEffect(() => {
    const steps = [uploadStepRef.current, createStepRef.current, sendStepRef.current]
      .filter((step): step is HTMLElement => step !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries.filter((entry) => entry.isIntersecting);
        const activeBandTop = window.innerHeight * 0.3;
        const activeBandBottom = window.innerHeight * 0.55;
        const visibleSteps = new Set(steps
          .filter((step) => {
            const bounds = step.getBoundingClientRect();
            return bounds.top < activeBandBottom && bounds.bottom > activeBandTop;
          })
          .map((step) => step.getAttribute("data-workflow-step")));
        if (
          window.matchMedia("(min-width: 1024px)").matches &&
          visibleSteps.has("create") &&
          visibleSteps.has("send")
        ) {
          // Keep the create step active while both desktop panels share the reading band.
          setActiveStep((current) => current === "send" ? current : "create");
          return;
        }

        const visibleStep = visibleEntries
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
          ?.target.getAttribute("data-workflow-step");
        if (
          visibleStep === "upload" ||
          visibleStep === "create" ||
          visibleStep === "send"
        ) {
          setActiveStep(visibleStep);
        }
      },
      { rootMargin: "-30% 0px -45% 0px", threshold: [0.1, 0.3, 0.6] },
    );
    steps.forEach((step) => {
      if (step) observer.observe(step);
    });
    return () => observer.disconnect();
  }, [videoUrl]);

  const maxClipLength = Math.max(
    1,
    Math.min(MAX_CLIP_SECONDS, videoSeconds || MAX_CLIP_SECONDS),
  );
  const maxStart = Math.max(0, videoSeconds - Math.min(clipLength, maxClipLength));
  const cropReady = videoDimensions.width > 0 && videoDimensions.height > 0;
  const cropViewportScale = cropReady
    ? Math.min(
        1,
        previewStageSize / videoDimensions.width,
        previewStageSize / videoDimensions.height,
      )
    : 1;
  const cropViewportSize = cropReady
    ? {
        width: videoDimensions.width * cropViewportScale,
        height: videoDimensions.height * cropViewportScale,
      }
    : { width: previewStageSize, height: previewStageSize };
  const {
    extensionStatus,
    sendStatus,
    sending,
    sendToWhatsApp,
    clearSendStatus,
  } = useWhatsAppExtension({
    files,
    durationSeconds: Math.min(clipLength, maxClipLength),
  });

  function scrollToStep(step: WorkflowStep) {
    setActiveStep(step);
    const target = {
      upload: uploadStepRef.current,
      create: createStepRef.current,
      send: sendStepRef.current,
    }[step];
    target?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  }

  function scrollToAudioField() {
    audioFieldRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "center",
    });
  }

  function seekCropPreview(time: number) {
    const video = cropperVideoRef.current;
    if (!video || !Number.isFinite(time)) return;

    const duration = Number.isFinite(video.duration) ? video.duration : time;
    const nextTime = Math.max(0, Math.min(time, duration));
    // Pause on the selected frame so the preview matches the chosen start time.
    video.pause();
    if (Math.abs(video.currentTime - nextTime) > 0.001) {
      video.currentTime = nextTime;
    }
  }

  function handleClipStartChange(event: ChangeEvent<HTMLInputElement>) {
    const nextStart = Number(event.target.value);
    setClipStart(nextStart);
    seekCropPreview(nextStart);
    clearGeneratedOutput();
  }

  function handleClipLengthChange(event: ChangeEvent<HTMLInputElement>) {
    const nextLength = Number(event.target.value);
    const nextMaxStart = Math.max(0, videoSeconds - Math.min(nextLength, maxClipLength));
    const nextStart = Math.min(clipStart, nextMaxStart);

    setClipLength(nextLength);
    if (nextStart !== clipStart) {
      setClipStart(nextStart);
      seekCropPreview(nextStart);
    }
    clearGeneratedOutput();
  }

  function clearGeneratedOutput() {
    setFiles(null);
    setOutputUrl(null);
    setAudioUrl(null);
    clearSendStatus();
  }

  function handleCropInteractionStart() {
    setCropInteractionActive(true);
    clearGeneratedOutput();
  }

  function handleCropInteractionEnd() {
    setCropInteractionActive(false);
  }

  function handleCropAreaChange(_area: Area, areaPixels: Area) {
    if (!cropResetPendingRef.current) return;
    cropResetPendingRef.current = false;
    setCroppedAreaPixels(areaPixels);
    setCropInteractionActive(false);
  }

  function handleCropComplete(_area: Area, areaPixels: Area) {
    cropResetPendingRef.current = false;
    setCroppedAreaPixels(areaPixels);
    setCropInteractionActive(false);
  }

  function handleCropMediaLoaded(
    width: number,
    height: number,
    duration: number,
  ) {
    setVideoDimensions({ width, height });
    const safeDuration = Number.isFinite(duration) ? duration : 0;
    setVideoSeconds(safeDuration);
    setClipLength(
      Math.max(1, Math.min(5, safeDuration || 5, MAX_CLIP_SECONDS)),
    );
  }

  function resetCrop() {
    if (crop.x === 0 && crop.y === 0 && zoom === 1) return;
    // Wait for the cropper to report fresh pixel bounds before allowing export.
    cropResetPendingRef.current = true;
    setCropInteractionActive(true);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    clearGeneratedOutput();
  }

  function chooseVideo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setFiles(null);
    if (file.size > MAX_FILE_BYTES) {
      setError("Choose a video smaller than 100 MB.");
      event.target.value = "";
      return;
    }
    if (
      !file.type.startsWith("video/") &&
      !/\.(mp4|mov|webm|m4v)$/i.test(file.name)
    ) {
      setError("Choose a video file to create an animated sticker.");
      event.target.value = "";
      return;
    }
    setVideoUrl(URL.createObjectURL(file));
    setVideoFile(file);
    setVideoSeconds(0);
    setVideoDimensions({ width: 0, height: 0 });
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setCropInteractionActive(false);
    cropResetPendingRef.current = false;
    setClipStart(0);
    setClipLength(5);
    setOutputUrl(null);
    setAudioUrl(null);
    window.setTimeout(() => {
      if (audioFile) scrollToStep("create");
      else scrollToAudioField();
    }, 0);
  }

  function chooseAudio(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setFiles(null);
    if (file.size > MAX_FILE_BYTES) {
      setError("Choose an audio file smaller than 100 MB.");
      event.target.value = "";
      return;
    }
    if (
      !file.type.startsWith("audio/") &&
      !/\.(mp3|wav|m4a|ogg|opus|aac|flac)$/i.test(file.name)
    ) {
      setError("Choose an audio file, such as MP3, WAV, M4A, or OGG.");
      event.target.value = "";
      return;
    }
    setAudioFile(file);
    setAudioUrl(null);
    setOutputUrl(null);
    window.setTimeout(() => scrollToStep("create"), 0);
  }

  function removeVideo() {
    setVideoUrl(null);
    setVideoFile(null);
    setVideoSeconds(0);
    setVideoDimensions({ width: 0, height: 0 });
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setCropInteractionActive(false);
    cropResetPendingRef.current = false;
    setClipStart(0);
    setFiles(null);
    setAudioUrl(null);
    setOutputUrl(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
    window.setTimeout(() => scrollToStep("upload"), 0);
  }

  function removeAudio() {
    setAudioFile(null);
    setFiles(null);
    setAudioUrl(null);
    setOutputUrl(null);
    if (audioInputRef.current) audioInputRef.current.value = "";
  }

  async function createSticker() {
    if (!videoFile) {
      setError("Choose a video first.");
      return;
    }
    if (!cropReady || !croppedAreaPixels) {
      setError("Wait for the video crop preview to finish loading.");
      return;
    }

    setBusy(true);
    setError("");
    clearSendStatus();
    setProgress(0);
    setFiles(null);
    setOutputUrl(null);
    setAudioUrl(null);

    try {
      const encoder = encoderRef.current ?? new StickerEncoder();
      encoderRef.current = encoder;
      const { files: generatedFiles, preview: generatedPreview } = await encoder.create(
        {
          audioFile,
          cropAreaPixels: croppedAreaPixels,
          durationSeconds: Math.min(clipLength, maxClipLength),
          startSeconds: Math.min(clipStart, maxStart),
          videoDimensions,
          videoFile,
        },
        {
          onProgress: (current) =>
            setProgress(Math.max(0, Math.min(100, Math.round(current * 100)))),
          onStatus: setStatus,
        },
      );

      setFiles(generatedFiles);
      setOutputUrl(URL.createObjectURL(generatedFiles.webp));
      setAudioUrl(URL.createObjectURL(generatedPreview));
      setProgress(100);
      setStatus("Your sticker assets are ready.");
      window.setTimeout(() => scrollToStep("send"), 100);
    } catch (caught) {
      setStatus("");
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero} data-studio-hero data-enter>
        <div className={styles.eyebrow} data-enter-part="eyebrow">
          <span className={styles.soundIcon}>♫</span>
          Sound sticker studio
        </div>
        <h1 className={styles.heroTitle}>
          <span className="block" data-enter-part="title-first">
            WhatsApp sound
          </span>
          <span
            className={`${styles.heroAccent} block`}
            data-enter-part="title-second"
          >
            stickers from video
          </span>
        </h1>
        <p className={styles.heroText} data-enter-part="lead">
          Turn a video up to 10 seconds long into an animated sticker with Opus audio.
        </p>
      </section>

      <WorkflowNavigation
        activeStep={activeStep}
        hasVideo={Boolean(videoUrl)}
        onNavigate={scrollToStep}
      />

      <section className={styles.studio} aria-label="Sticker maker">
        <UploadPanel
          audioFieldRef={audioFieldRef}
          audioFile={audioFile}
          audioInputRef={audioInputRef}
          stepRef={uploadStepRef}
          videoFile={videoFile}
          videoInputRef={videoInputRef}
          videoSeconds={videoSeconds}
          onAudioChange={chooseAudio}
          onContinue={() => scrollToStep("create")}
          onRemoveAudio={removeAudio}
          onRemoveVideo={removeVideo}
          onVideoChange={chooseVideo}
        />

        {videoUrl && (
          <CropCreatePanel
            busy={busy}
            clipLength={clipLength}
            clipStart={clipStart}
            crop={crop}
            cropInteractionActive={cropInteractionActive}
            cropReady={cropReady}
            cropViewportSize={cropViewportSize}
            durationSeconds={videoSeconds}
            error={error}
            getVideoDuration={() => cropperVideoRef.current?.duration ?? 0}
            hasCropArea={Boolean(croppedAreaPixels)}
            maxClipLength={maxClipLength}
            maxStart={maxStart}
            progress={progress}
            previewStageRef={previewStageRef}
            status={status}
            stepRef={createStepRef}
            videoUrl={videoUrl}
            zoom={zoom}
            onClipLengthChange={handleClipLengthChange}
            onClipStartChange={handleClipStartChange}
            onCreate={createSticker}
            onCropAreaChange={handleCropAreaChange}
            onCropChange={setCrop}
            onCropComplete={handleCropComplete}
            onInteractionEnd={handleCropInteractionEnd}
            onInteractionStart={handleCropInteractionStart}
            onMediaLoaded={handleCropMediaLoaded}
            onResetCrop={resetCrop}
            onVideoRefChange={(video) => {
              cropperVideoRef.current = video;
            }}
            onZoomChange={setZoom}
          />
        )}

        {videoUrl && (
          <SendPanel
            audioUrl={audioUrl}
            durationSeconds={Math.min(clipLength, maxClipLength)}
            extensionStatus={extensionStatus}
            files={files}
            outputUrl={outputUrl}
            sending={sending}
            sendStatus={sendStatus}
            stepRef={sendStepRef}
            onEditOutput={() => {
              clearGeneratedOutput();
              scrollToStep("create");
            }}
            onSend={sendToWhatsApp}
          />
        )}
      </section>

      <ExtensionGuide />

    </main>
  );
}
