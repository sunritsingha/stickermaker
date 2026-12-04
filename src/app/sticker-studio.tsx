"use client";

import JSZip from "jszip";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { FFmpeg } from "@ffmpeg/ffmpeg";
import Cropper, { type Area, type Point } from "react-easy-crop";

const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_CLIP_SECONDS = 10;
const MAX_WEBP_BYTES = 500_000;
const STICKER_FILE_NAME = "sticker";
const EXTENSION_GUIDE_SEEN_KEY = "stickermaker-extension-guide-seen";
const CORE_VERSION = "0.12.10";
const WEBP_ENCODING_PROFILES = [
  { fps: 18, quality: 75 },
  { fps: 16, quality: 70 },
  { fps: 15, quality: 65 },
  { fps: 12, quality: 55 },
  { fps: 10, quality: 45 },
  { fps: 8, quality: 35 },
  { fps: 6, quality: 25 },
];

const styles = {
  page: "mx-auto w-[calc(100%-10rem)] max-w-[68rem] py-7 max-[1023px]:mx-0 max-[1023px]:ml-4 max-[1023px]:mr-16 max-[1023px]:w-auto max-[1023px]:py-5",
  hero: "mx-auto mb-8 max-w-[50rem] text-center max-[760px]:mb-6",
  eyebrow: "mb-4 inline-flex items-center gap-2 text-[0.8125rem] font-medium text-green",
  soundIcon: "text-base",
  heroTitle: "text-[clamp(2.75rem,5vw,4rem)] leading-[1.02] tracking-[-0.045em] font-medium text-balance max-[760px]:tracking-[-0.035em] max-[430px]:text-[clamp(2rem,8.5vw,2.25rem)]",
  heroAccent: "text-green",
  heroText: "mx-auto mt-6 max-w-[34rem] text-base leading-[1.7] text-muted max-[430px]:max-w-[21.25rem] max-[430px]:text-sm",
  studio: "grid min-w-0 gap-6 lg:grid-cols-2",
  panel: "rounded-[1.375rem] border border-border bg-surface shadow-[0_1rem_3rem_rgb(0_0_0_/_0.16)]",
  editor: "min-w-0 scroll-mt-6 p-6 max-[760px]:p-5 max-[430px]:p-4",
  workflowNav: "fixed right-5 top-1/2 z-50 flex -translate-y-1/2 flex-col gap-1 rounded-full border border-border bg-surface/90 p-1.5 shadow-[0_0.75rem_2rem_rgb(0_0_0_/_0.28)] backdrop-blur-lg max-[1023px]:right-2",
  workflowDot: "grid size-11 place-items-center rounded-full transition-colors hover:bg-surface-raised focus-visible:outline-offset-2",
  workflowDotMarker: "size-2.5 rounded-full bg-muted transition-all",
  workflowDotActive: "bg-green shadow-[0_0_0_4px_rgb(193_241_123_/_14%)]",
  sectionHeading: "flex items-center gap-3",
  sectionHeadingSecondary: "mt-4 flex items-center gap-3",
  sectionTitle: "text-[1.375rem] font-medium tracking-[-0.02em] max-[760px]:text-xl",
  subsectionTitle: "text-[0.9375rem] font-medium tracking-[-0.0125rem]",
  sectionDescription: "mt-1 text-[0.8125rem] text-muted",
  mediaGrid: "mt-5 grid min-w-0 gap-6 md:grid-cols-2",
  mediaField: "flex min-w-0 flex-col",
  mediaContent: "mt-4 flex flex-col gap-2",
  hiddenInput: "hidden",
  dropzone: "flex min-h-[4.375rem] w-full flex-row items-center justify-start gap-3 rounded-xl border border-dashed border-[#465443] bg-[#151a16] px-3 text-left text-inherit transition duration-150 ease-out hover:border-green hover:bg-[#192019] active:scale-[0.995]",
  uploadIcon: "grid size-10 shrink-0 place-items-center rounded-lg border border-green/20 bg-green/10 text-xl text-green",
  dropTitle: "text-sm font-medium",
  dropSub: "text-[0.8125rem] text-muted",
  fileCard: "flex min-h-[4.375rem] items-center gap-3 rounded-xl border border-border bg-[#171d18] p-3",
  fileIcon: "grid size-10 shrink-0 place-items-center rounded-lg bg-[#26301f] text-sm text-green",
  audioFileIcon: "bg-[#26301f] text-lg text-green",
  fileDetails: "flex min-w-0 flex-1 flex-col items-start gap-1",
  fileName: "max-w-full truncate text-sm font-medium",
  fileMeta: "max-w-full truncate text-[0.8125rem] text-muted",
  removeButton: "grid size-11 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-[1.375rem] text-muted transition-colors hover:bg-[#281918] hover:text-danger",
  audioPicker: "flex min-h-[4.375rem] w-full items-center gap-3 rounded-xl border border-border bg-[#171d18] p-2.5 text-left transition-colors hover:border-[#53654c] hover:bg-[#1b231c] disabled:cursor-not-allowed disabled:opacity-55",
  audioPickerIcon: "grid size-9 shrink-0 place-items-center rounded-lg bg-[#26301f] text-lg text-green",
  audioPickerCopy: "flex min-w-0 flex-1 flex-col gap-1",
  audioPickerTitle: "text-sm font-medium",
  audioPickerMeta: "text-[0.8125rem] text-muted",
  mediaContinue: "min-h-11 rounded-lg border border-[#394833] bg-[#1a2117] px-3 text-[0.8125rem] font-medium text-muted transition hover:border-green/60 hover:text-green",
  trimControls: "mt-4",
  rangeLabel: "mt-3 flex items-center justify-between text-[0.8125rem] text-[#c3cbc5]",
  rangeValue: "font-medium text-green",
  range: "mt-3 h-11 w-full cursor-pointer accent-green disabled:cursor-wait",
  rangeEnds: "mt-2 flex items-center justify-between text-[0.8125rem] text-muted",
  createButton: "mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-green px-4 text-base font-medium text-[#11170b] transition-transform duration-150 hover:-translate-y-px hover:bg-[#c8ff85] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50",
  spinner: "size-3.5 animate-spin rounded-full border-2 border-[#11170b]/25 border-t-[#11170b]",
  progressWrap: "mt-3",
  progressTrack: "h-1.5 overflow-hidden rounded-full bg-[#2a302b]",
  progressBar: "h-full rounded-full bg-green transition-[width] duration-200",
  progressText: "mt-2 flex items-center justify-between gap-2 text-[0.8125rem] text-muted",
  errorMessage: "mt-3 rounded-[0.6875rem] border border-[#53302d] bg-[#211514] px-3 py-3 text-sm leading-relaxed text-[#ffaaa1]",
  previewTop: "flex items-center justify-between text-[0.8125rem] font-medium text-muted",
  previewDuration: "rounded-md bg-[#26301f] px-2.5 py-1 text-[0.8125rem] font-medium text-green",
  previewStage: "relative mx-auto mt-4 grid aspect-square min-w-0 w-[min(100%,18rem)] place-items-center overflow-hidden rounded-3xl border border-border bg-[#111411] [background-image:linear-gradient(45deg,#151916_25%,transparent_25%),linear-gradient(-45deg,#151916_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#151916_75%),linear-gradient(-45deg,transparent_75%,#151916_75%)] [background-position:0_0,0_0.5rem,0.5rem_-0.5rem,-0.5rem_0] [background-size:1rem_1rem]",
  cropPreviewStage: "bg-[#111411] [background-image:none]",
  cropViewport: "relative max-w-full overflow-hidden",
  stickerPreview: "size-full object-cover",
  cropControls: "mt-3 flex justify-start",
  cropReset: "min-h-11 rounded-lg border border-[#394833] bg-[#1a2117] px-3 text-[0.8125rem] font-medium text-muted transition-[border-color] hover:border-green/60 disabled:cursor-not-allowed disabled:opacity-50",
  previewPlaceholder: "flex flex-col items-center gap-3",
  placeholderSticker: "grid size-[8.25rem] place-items-center rounded-[2.5rem] border-4 border-[#f1f3eb] bg-linear-to-br from-[#c0f581] to-[#6ea73d] text-[3.875rem] shadow-[0_1.125rem_2.75rem_rgb(132_197_76_/_0.22)]",
  previewPlaceholderText: "max-w-[18rem] text-center text-[0.8125rem] leading-relaxed text-muted",
  previewTip: "mt-6 rounded-xl border border-border bg-[#151a16]",
  tipCard: "flex gap-3 p-4",
  tipIcon: "text-lg text-green",
  tipText: "text-sm font-medium",
  tipDescription: "mt-1 text-[0.8125rem] leading-relaxed text-muted",
  outputPanel: "mt-4 rounded-xl border border-border bg-[#151a16] p-3",
  outputHeader: "flex items-center gap-3",
  successCheck: "grid size-[1.8125rem] shrink-0 place-items-center rounded-full bg-green text-xs font-black text-[#13200b]",
  outputHeaderCopy: "flex flex-col gap-1",
  outputTitle: "text-sm font-medium",
  outputSubtitle: "text-[0.8125rem] text-muted",
  audioPreview: "mt-3 block h-[2.375rem] w-full accent-green",
  audioNote: "mt-2 block text-[0.8125rem] leading-relaxed text-muted",
  extensionDelivery: "mt-3",
  extensionStatus: "text-[0.8125rem] leading-relaxed text-[#b4c0b1]",
  downloadButton: "flex min-h-11 w-full items-center justify-between rounded-lg bg-green px-3 text-[0.8125rem] font-medium text-[#17200f] transition hover:-translate-y-px hover:bg-[#c8ff85] disabled:cursor-not-allowed disabled:opacity-55",
  extensionButton: "mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#53654c] bg-transparent px-4 text-sm font-medium text-green transition hover:border-green hover:bg-green/10 disabled:cursor-not-allowed disabled:opacity-55",
  sendSpinner: "size-3 animate-spin rounded-full border-2 border-green/25 border-t-green",
  sendSuccess: "mt-2 text-[0.8125rem] leading-relaxed text-[#8ee6a1]",
  outputActions: "mt-3 grid gap-2 min-[480px]:grid-cols-[minmax(0,1fr)_auto]",
  editOutputButton: "min-h-11 rounded-lg border border-[#394833] px-3 text-[0.8125rem] font-medium text-muted transition hover:border-green/60 hover:text-green",
  individualDownloads: "group mt-3 border-t border-border pt-3",
  individualDownloadsSummary: "flex list-none cursor-pointer items-center justify-between gap-3 text-[0.8125rem] font-medium text-muted transition-colors hover:text-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/50 [&::-webkit-details-marker]:hidden",
  outputFiles: "mt-2 grid grid-cols-2 gap-2",
  outputFile: "flex min-w-0 flex-col items-start gap-1 rounded-lg border border-[#30392e] bg-[#1a2117] p-2.5 text-left transition hover:-translate-y-px hover:border-green hover:bg-[#20291b]",
  outputFileTop: "flex w-full items-center justify-between",
  outputFileArrow: "size-4 shrink-0 text-muted transition-transform group-hover:translate-y-0.5 group-hover:text-green",
  outputFileType: "text-[0.8125rem] font-medium text-green",
  outputFileName: "text-[0.8125rem] font-medium",
  outputFileSize: "text-[0.8125rem] text-muted",
  outputNote: "mt-2 text-[0.75rem] leading-relaxed text-muted",
  extensionHelpButton: "group fixed bottom-5 right-5 z-50 grid size-12 place-items-center rounded-full border border-green/50 bg-green text-xl font-semibold text-[#11170b] shadow-[0_0.75rem_2rem_rgb(0_0_0_/_35%)] transition hover:-translate-y-0.5 hover:bg-[#c8ff85] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green",
  extensionHelpTooltip: "pointer-events-none absolute right-[calc(100%+0.75rem)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
  extensionGuideDialog: "extension-guide-scrollbar fixed inset-0 m-auto max-h-[min(90svh,48rem)] w-[calc(100%-2rem)] max-w-[36rem] overflow-y-auto rounded-2xl border border-border bg-[#111711] p-0 text-foreground shadow-[0_1.5rem_4rem_rgb(0_0_0_/_55%)] backdrop:bg-black/70 backdrop:backdrop-blur-sm",
  extensionGuideDialogContent: "p-5 sm:p-6",
  extensionGuideDialogHeader: "flex items-start justify-between gap-4",
  extensionGuideEyebrow: "text-[0.75rem] font-medium uppercase tracking-[0.12em] text-green",
  extensionGuideDialogTitle: "mt-2 text-[1.375rem] font-medium tracking-[-0.025em]",
  extensionGuideDialogDescription: "mt-2 max-w-[31rem] text-sm leading-relaxed text-muted",
  extensionGuideClose: "grid size-10 shrink-0 place-items-center rounded-lg border border-border text-lg text-muted transition hover:border-green/60 hover:text-green",
  extensionGuideDownload: "mt-4 flex min-h-12 w-full items-center justify-between rounded-lg bg-green px-4 text-sm font-medium text-[#17200f] transition hover:-translate-y-px hover:bg-[#c8ff85]",
  extensionGuideSteps: "mt-5 grid gap-2.5",
  extensionGuideStep: "flex gap-3 rounded-xl border border-border bg-[#171d18] p-3.5",
  extensionGuideStepNumber: "grid size-7 shrink-0 place-items-center rounded-lg bg-green/10 text-xs font-semibold text-green",
  extensionGuideStepText: "text-[0.8125rem] leading-relaxed text-muted",
  extensionGuideStepTitle: "mb-0.5 block text-sm font-medium text-foreground",
  extensionGuideNote: "mt-4 rounded-lg border border-[#394833] bg-[#1a2117] p-3 text-[0.75rem] leading-relaxed text-muted",
} as const;

type StickerFiles = {
  stickerName: string;
  webp: Blob;
  ogg: Blob;
  zip: Blob;
};

type WorkflowStep = "upload" | "create" | "send";

type ExtensionMessage = Record<string, unknown> & { type: string };

function getSquareCropFilter(area: Area, sourceWidth: number, sourceHeight: number) {
  const width = Math.floor(sourceWidth);
  const height = Math.floor(sourceHeight);
  const size = Math.floor(Math.min(area.width, area.height, width, height));

  if (
    !Number.isFinite(size) ||
    size < 1 ||
    !Number.isFinite(area.x) ||
    !Number.isFinite(area.y)
  ) {
    throw new Error("The video crop is not ready. Reposition the frame and try again.");
  }

  const x = Math.max(0, Math.min(Math.round(area.x), width - size));
  const y = Math.max(0, Math.min(Math.round(area.y), height - size));
  return `crop=${size}:${size}:${x}:${y},scale=512:512:flags=lanczos,setsar=1`;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extensionFor(file: File) {
  const extension = file.name.match(/\.[a-zA-Z0-9]{1,8}$/)?.[0].toLowerCase();
  return extension || (file.type.startsWith("audio/") ? ".audio" : ".video");
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = error.message;
    if (typeof message === "string") return message;
  }
  return "An unknown error occurred while creating the sticker.";
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isExtensionMessage(value: unknown): value is ExtensionMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string"
  );
}

async function blobToBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export default function StickerStudio() {
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const cropperVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const uploadStepRef = useRef<HTMLElement>(null);
  const audioFieldRef = useRef<HTMLDivElement>(null);
  const createStepRef = useRef<HTMLElement>(null);
  const sendStepRef = useRef<HTMLElement>(null);
  const cropResetPendingRef = useRef(false);
  const sendRequestRef = useRef<string | null>(null);
  const sendTimeoutRef = useRef<number | null>(null);
  const extensionGuideDialogRef = useRef<HTMLDialogElement>(null);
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
  const [extensionStatus, setExtensionStatus] = useState<
    "checking" | "connected" | "missing"
  >("checking");
  const [sendStatus, setSendStatus] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      ffmpegRef.current?.terminate();
    };
  }, []);

  useEffect(() => {
    if (window.localStorage.getItem(EXTENSION_GUIDE_SEEN_KEY)) return;

    const dialog = extensionGuideDialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    window.localStorage.setItem(EXTENSION_GUIDE_SEEN_KEY, "true");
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

  useEffect(() => {
    let handshakeTimeout: number | null = null;
    const handleExtensionMessage = (event: MessageEvent<unknown>) => {
      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        !isExtensionMessage(event.data)
      ) {
        return;
      }

      if (event.data.type === "WASM_EXT_READY") {
        setExtensionStatus("connected");
        if (handshakeTimeout !== null) window.clearTimeout(handshakeTimeout);
        return;
      }

      if (
        event.data.type !== "WASM_SEND_RESULT" ||
        event.data.requestId !== sendRequestRef.current
      ) {
        return;
      }

      if (sendTimeoutRef.current !== null) {
        window.clearTimeout(sendTimeoutRef.current);
        sendTimeoutRef.current = null;
      }
      sendRequestRef.current = null;
      setSending(false);
      setSendStatus(
        event.data.ok === true
          ? `Sent to ${typeof event.data.chatName === "string" ? event.data.chatName : "your WhatsApp"}.`
          : typeof event.data.error === "string"
            ? `Could not send: ${event.data.error}`
            : "Could not send. Check WhatsApp Web and try again.",
      );
    };

    window.addEventListener("message", handleExtensionMessage);
    window.postMessage({ type: "WASM_PING" }, window.location.origin);
    handshakeTimeout = window.setTimeout(() => {
      setExtensionStatus((current) => current === "checking" ? "missing" : current);
    }, 1500);

    return () => {
      window.removeEventListener("message", handleExtensionMessage);
      if (handshakeTimeout !== null) window.clearTimeout(handshakeTimeout);
      if (sendTimeoutRef.current !== null) {
        window.clearTimeout(sendTimeoutRef.current);
      }
    };
  }, []);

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
    setSendStatus("");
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

  function resetCrop() {
    if (crop.x === 0 && crop.y === 0 && zoom === 1) return;
    cropResetPendingRef.current = true;
    setCropInteractionActive(true);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    clearGeneratedOutput();
  }

  async function sendToWhatsApp() {
    if (!files || extensionStatus !== "connected") return;

    const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sendRequestRef.current = requestId;
    setSending(true);
    setSendStatus("Preparing the sticker for the extension…");

    try {
      const [webpBase64, oggBase64] = await Promise.all([
        blobToBase64(files.webp),
        blobToBase64(files.ogg),
      ]);
      if (sendRequestRef.current !== requestId) return;

      setSendStatus("Sending through the extension…");
      sendTimeoutRef.current = window.setTimeout(() => {
        if (sendRequestRef.current !== requestId) return;
        sendRequestRef.current = null;
        sendTimeoutRef.current = null;
        setSending(false);
        setSendStatus("Could not send: the extension did not respond. Check that it is enabled and WhatsApp Web is open.");
      }, 60_000);
      window.postMessage(
        {
          type: "WASM_SEND_STICKER",
          requestId,
          payload: {
            durationSec: Math.min(clipLength, maxClipLength),
            webpBase64,
            oggBase64,
            target: "self",
          },
        },
        window.location.origin,
      );
    } catch (caught) {
      sendRequestRef.current = null;
      setSending(false);
      setSendStatus(`Could not prepare the sticker: ${getErrorMessage(caught)}`);
    }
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

  async function getFFmpeg() {
    if (ffmpegRef.current?.loaded) return ffmpegRef.current;

    const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
      import("@ffmpeg/ffmpeg"),
      import("@ffmpeg/util"),
    ]);
    const ffmpeg = new FFmpeg();
    const baseUrl = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE_VERSION}/dist/esm`;

    setStatus("Loading FFmpeg in your browser…");
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseUrl}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${baseUrl}/ffmpeg-core.wasm`, "application/wasm"),
    });

    ffmpegRef.current = ffmpeg;
    return ffmpeg;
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
    setSendStatus("");
    setProgress(0);
    setFiles(null);
    setOutputUrl(null);
    setAudioUrl(null);

    try {
      const stickerFileName = STICKER_FILE_NAME;
      const cropFilter = getSquareCropFilter(
        croppedAreaPixels,
        videoDimensions.width,
        videoDimensions.height,
      );
      const ffmpeg = await getFFmpeg();
      const inputName = `source${extensionFor(videoFile)}`;
      const audioName = audioFile ? `sound${extensionFor(audioFile)}` : inputName;
      const duration = Math.min(clipLength, maxClipLength);
      const start = Math.min(clipStart, maxStart);
      const filesToClean = new Set([
        inputName,
        audioName,
        "sticker.webp",
        "sticker.ogg",
        "preview.mp3",
      ]);
      const progressListener = ({ progress: current }: { progress: number }) => {
        setProgress(Math.max(0, Math.min(100, Math.round(current * 100))));
      };

      ffmpeg.on("progress", progressListener);
      let generatedFiles: StickerFiles | null = null;
      let generatedPreview: Blob | null = null;
      try {
        setStatus("Preparing your video…");
        await ffmpeg.writeFile(inputName, new Uint8Array(await videoFile.arrayBuffer()));
        if (audioFile) {
          await ffmpeg.writeFile(audioName, new Uint8Array(await audioFile.arrayBuffer()));
        }

        let stickerSize = 0;
        let webpData: Uint8Array | null = null;
        for (const profile of WEBP_ENCODING_PROFILES) {
          setStatus(
            `Encoding animated WebP (${profile.fps} fps, quality ${profile.quality})…`,
          );
          const stickerExit = await ffmpeg.exec([
            "-ss",
            start.toFixed(2),
            "-t",
            duration.toFixed(2),
            "-i",
            inputName,
            "-vf",
            `fps=${profile.fps},${cropFilter}`,
            "-an",
            "-c:v",
            "libwebp_anim",
            "-loop",
            "0",
            "-q:v",
            String(profile.quality),
            "-compression_level",
            "5",
            "-preset",
            "picture",
            "sticker.webp",
          ]);
          if (stickerExit !== 0) {
            throw new Error("FFmpeg could not encode this video as animated WebP.");
          }

          const encodedSticker = await ffmpeg.readFile("sticker.webp");
          if (typeof encodedSticker === "string") {
            throw new Error("FFmpeg returned an unexpected WebP output format.");
          }
          webpData = encodedSticker;
          stickerSize = encodedSticker.length;
          if (stickerSize <= MAX_WEBP_BYTES) break;
        }
        if (stickerSize > MAX_WEBP_BYTES) {
          throw new Error(
            "This clip could not be compressed within 500 KB. Try a shorter clip or one with less motion.",
          );
        }
        if (!webpData) {
          throw new Error("FFmpeg did not return an animated WebP sticker.");
        }

        setStatus("Encoding the Ogg Opus audio…");
        const audioExit = await ffmpeg.exec([
          "-ss",
          start.toFixed(2),
          "-t",
          duration.toFixed(2),
          "-i",
          audioName,
          "-vn",
          "-ac",
          "1",
          "-ar",
          "48000",
          "-c:a",
          "libopus",
          "-b:a",
          "32k",
          "-application",
          "audio",
          "-f",
          "ogg",
          "sticker.ogg",
        ]);
        if (audioExit !== 0) {
          throw new Error(
            audioFile
              ? "FFmpeg could not encode this audio. Try an MP3, WAV, M4A, or OGG file."
              : "No audio track was found in this video. Add a separate audio file and try again.",
          );
        }

        const oggData = await ffmpeg.readFile("sticker.ogg");
        if (typeof oggData === "string") {
          throw new Error("FFmpeg returned an unexpected output format.");
        }

        const webpBytes = new Uint8Array(webpData.length);
        const oggBytes = new Uint8Array(oggData.length);
        webpBytes.set(webpData);
        oggBytes.set(oggData);
        const webp = new Blob([webpBytes.buffer], { type: "image/webp" });
        const ogg = new Blob([oggBytes.buffer], { type: "audio/ogg; codecs=opus" });
        let preview = ogg;
        const audio = document.createElement("audio");
        if (audio.canPlayType('audio/ogg; codecs="opus"') === "") {
          setStatus("Preparing browser audio preview…");
          const previewExit = await ffmpeg.exec([
            "-ss",
            start.toFixed(2),
            "-t",
            duration.toFixed(2),
            "-i",
            audioName,
            "-vn",
            "-ac",
            "1",
            "-ar",
            "44100",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "96k",
            "-f",
            "mp3",
            "preview.mp3",
          ]);
          if (previewExit !== 0) {
            throw new Error("FFmpeg could not prepare the browser audio preview.");
          }

          const previewData = await ffmpeg.readFile("preview.mp3");
          if (typeof previewData === "string") {
            throw new Error("FFmpeg returned an unexpected browser audio preview format.");
          }
          const previewBytes = new Uint8Array(previewData.length);
          previewBytes.set(previewData);
          preview = new Blob([previewBytes.buffer], { type: "audio/mpeg" });
        }
        generatedPreview = preview;
        const zip = new JSZip();
        zip.file(        `${stickerFileName}.webp`, webp);
        zip.file(        `${stickerFileName}.ogg`, ogg);
        zip.file(
          "README.txt",
          "Sound sticker assets\n\n" +
            `${stickerFileName}.webp is the visual sticker. ${stickerFileName}.ogg is its Opus audio track.\n` +
            "WhatsApp links these as a sound sticker when sent through a compatible sound-sticker flow.\n" +
            "The 500 KB limit applies only to the animated WebP; it does not cap the audio file.\n" +
            "This ZIP contains the paired assets; it is not itself a WhatsApp-importable sticker pack.\n",
        );
        const zipBlob = await zip.generateAsync({ type: "blob" });

        generatedFiles = { stickerName: stickerFileName, webp, ogg, zip: zipBlob };
      } finally {
        ffmpeg.off("progress", progressListener);
        const files = await ffmpeg.listDir(".");
        for (const file of files) {
          if (!file.isDir && filesToClean.has(file.name)) {
            await ffmpeg.deleteFile(file.name);
          }
        }
      }

      if (!generatedFiles || !generatedPreview) {
        throw new Error("FFmpeg did not return the sticker files.");
      }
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
      <section className={styles.hero}>
        <div className={styles.eyebrow}>
          <span className={styles.soundIcon}>♫</span>
          Sound sticker studio
        </div>
        <h1 className={styles.heroTitle}>
          WhatsApp sound<br />
          <span className={styles.heroAccent}>stickers from video</span>
        </h1>
        <p className={styles.heroText}>
          Turn a video up to 10 seconds long into an animated sticker with Opus audio.
        </p>
      </section>

      <button
        className={styles.extensionHelpButton}
        type="button"
        aria-label="How to use Sticker Lab"
        aria-haspopup="dialog"
        aria-controls="extension-guide-dialog"
        aria-describedby="extension-guide-tooltip"
        onClick={() => extensionGuideDialogRef.current?.showModal()}
      >
        <span aria-hidden="true">?</span>
        <span
          className={styles.extensionHelpTooltip}
          id="extension-guide-tooltip"
          role="tooltip"
        >
          How to use
        </span>
      </button>

      <nav className={styles.workflowNav} aria-label="Sticker workflow">
        <button
          className={styles.workflowDot}
          type="button"
          title="Upload video"
          aria-label="Go to upload video"
          aria-current={activeStep === "upload" ? "step" : undefined}
          onClick={() => scrollToStep("upload")}
        >
          <span className={`${styles.workflowDotMarker} ${activeStep === "upload" ? styles.workflowDotActive : ""}`} />
        </button>
        {videoUrl && (
          <>
            <button
              className={styles.workflowDot}
              type="button"
              title="Crop and create"
              aria-label="Go to crop and create"
              aria-current={activeStep === "create" ? "step" : undefined}
              onClick={() => scrollToStep("create")}
            >
              <span className={`${styles.workflowDotMarker} ${activeStep === "create" ? styles.workflowDotActive : ""}`} />
            </button>
            <button
              className={styles.workflowDot}
              type="button"
              title="Send sticker"
              aria-label="Go to send sticker"
              aria-current={activeStep === "send" ? "step" : undefined}
              onClick={() => scrollToStep("send")}
            >
              <span className={`${styles.workflowDotMarker} ${activeStep === "send" ? styles.workflowDotActive : ""}`} />
            </button>
          </>
        )}
      </nav>

      <section className={styles.studio} aria-label="Sticker maker">
        <section
          ref={uploadStepRef}
          id="workflow-upload"
          data-workflow-step="upload"
          className={`${styles.panel} ${styles.editor} lg:col-span-2`}
        >
          <div>
            <h2 className={styles.sectionTitle}>Video and sound</h2>
            <p className={styles.sectionDescription}>Choose a video and its optional audio track</p>
          </div>

          <div className={styles.mediaGrid}>
            <div className={styles.mediaField}>
              <h3 className={styles.subsectionTitle}>Video clip</h3>
              <p className={styles.sectionDescription}>MP4, MOV, or WebM, up to 100 MB</p>
              <input
                ref={videoInputRef}
                className={styles.hiddenInput}
                type="file"
                accept="video/*"
                onChange={chooseVideo}
              />
              <div className={styles.mediaContent}>
                {!videoFile ? (
                  <button
                    className={styles.dropzone}
                    onClick={() => videoInputRef.current?.click()}
                    type="button"
                  >
                    <span className={styles.uploadIcon} aria-hidden="true">↑</span>
                    <span className={styles.audioPickerCopy}>
                      <strong className={styles.dropTitle}>Choose a video file</strong>
                      <small className={styles.dropSub}>MP4, MOV, or WebM</small>
                    </span>
                  </button>
                ) : (
                  <div className={styles.fileCard}>
                    <div className={styles.fileIcon}>▶</div>
                    <div className={styles.fileDetails}>
                      <strong className={styles.fileName}>{videoFile.name}</strong>
                      <span className={styles.fileMeta}>
                        {formatBytes(videoFile.size)}
                        {videoSeconds ? ` · ${videoSeconds.toFixed(1)} sec` : ""}
                      </span>
                    </div>
                    <button
                      className={styles.removeButton}
                      onClick={removeVideo}
                      type="button"
                      aria-label="Remove video"
                    >
                      <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16" fill="none">
                        <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div ref={audioFieldRef} className={styles.mediaField}>
              <h3 className={styles.subsectionTitle}>Audio track</h3>
              <p className={styles.sectionDescription}>Use clip audio or add a separate track</p>
              <input
                ref={audioInputRef}
                className={styles.hiddenInput}
                type="file"
                accept="audio/*,.opus"
                onChange={chooseAudio}
              />
              <div className={styles.mediaContent}>
                {audioFile ? (
                  <div className={styles.fileCard}>
                    <div className={`${styles.fileIcon} ${styles.audioFileIcon}`}>♫</div>
                    <div className={styles.fileDetails}>
                      <strong className={styles.fileName}>{audioFile.name}</strong>
                      <span className={styles.fileMeta}>{formatBytes(audioFile.size)} · Separate audio track</span>
                    </div>
                    <button
                      className={styles.removeButton}
                      onClick={removeAudio}
                      type="button"
                      aria-label="Remove audio"
                    >
                      <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16" fill="none">
                        <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      className={styles.audioPicker}
                      onClick={() => audioInputRef.current?.click()}
                      type="button"
                      disabled={!videoFile}
                    >
                      <span className={styles.audioPickerIcon}>♫</span>
                      <span className={styles.audioPickerCopy}>
                        <strong className={styles.audioPickerTitle}>Add an audio file</strong>
                        <small className={styles.audioPickerMeta}>MP3, WAV, M4A, OGG, Opus</small>
                      </span>
                    </button>
                    {videoFile && (
                      <button
                        className={styles.mediaContinue}
                        type="button"
                        onClick={() => scrollToStep("create")}
                      >
                        Use video audio <span aria-hidden="true">→</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {videoUrl && <section
          ref={createStepRef}
          id="workflow-create"
          data-workflow-step="create"
          className={`${styles.panel} ${styles.editor}`}
          aria-label="Crop and create sticker"
        >
          <div className={styles.sectionHeading}>
            <div>
              <h2 className={styles.sectionTitle}>Crop and create</h2>
              <p className={styles.sectionDescription}>Frame your clip and set its duration before creating</p>
            </div>
          </div>

          <div className={styles.sectionHeadingSecondary}>
            <div>
              <h3 className={styles.subsectionTitle}>Square crop</h3>
              <p className={styles.sectionDescription}>Drag to reposition. Pinch or scroll to zoom.</p>
            </div>
          </div>
          <div
            ref={previewStageRef}
            className={`${styles.previewStage} ${styles.cropPreviewStage}`}
          >
            <div
              className={styles.cropViewport}
              style={{
                width: cropViewportSize.width,
                height: cropViewportSize.height,
              }}
            >
              <Cropper
                video={videoUrl}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={handleCropComplete}
                onCropAreaChange={handleCropAreaChange}
                onInteractionStart={handleCropInteractionStart}
                onInteractionEnd={handleCropInteractionEnd}
                onMediaLoaded={(mediaSize) => {
                  setVideoDimensions({
                    width: mediaSize.naturalWidth,
                    height: mediaSize.naturalHeight,
                  });
                  const duration = cropperVideoRef.current?.duration ?? 0;
                  const safeDuration = Number.isFinite(duration) ? duration : 0;
                  setVideoSeconds(safeDuration);
                  setClipLength(
                    Math.max(1, Math.min(5, safeDuration || 5, MAX_CLIP_SECONDS)),
                  );
                }}
                setVideoRef={(ref) => {
                  cropperVideoRef.current = ref.current;
                }}
                mediaProps={{
                  muted: true,
                  loop: true,
                  playsInline: true,
                  autoPlay: true,
                }}
                cropperProps={{
                  role: "group",
                  "aria-label": "Square sticker crop. Use arrow keys to refine the framing.",
                }}
                style={{
                  cropAreaStyle: {
                    border: "2px solid #c1f17b",
                    color: "rgb(0 0 0 / 58%)",
                  },
                }}
                showGrid
                roundCropAreaPixels
              />
            </div>
          </div>
          <div className={styles.cropControls}>
            <button
              className={styles.cropReset}
              type="button"
              onClick={resetCrop}
              disabled={busy || !cropReady || cropInteractionActive}
            >
              Reset crop
            </button>
          </div>

          <div className={styles.sectionHeadingSecondary}>
            <div>
              <h3 className={styles.subsectionTitle}>Clip duration</h3>
              <p className={styles.sectionDescription}>Choose a short reaction up to 10 seconds</p>
            </div>
          </div>
          <div className={styles.trimControls}>
            <label className={styles.rangeLabel} htmlFor="clip-start">
              <span>Start time</span>
              <span className={styles.rangeValue}>{Math.min(clipStart, maxStart).toFixed(2)}s</span>
            </label>
            <input
              id="clip-start"
              className={styles.range}
              type="range"
              min="0"
              max={maxStart.toFixed(2)}
              step="0.01"
              value={Math.min(clipStart, maxStart).toFixed(2)}
              onChange={handleClipStartChange}
              disabled={busy || !videoSeconds}
            />
            <label className={styles.rangeLabel} htmlFor="clip-length">
              <span>Duration</span>
              <span className={styles.rangeValue}>{Math.min(clipLength, maxClipLength).toFixed(1)}s</span>
            </label>
            <input
              id="clip-length"
              className={styles.range}
              type="range"
              min="1"
              max={maxClipLength.toFixed(1)}
              step="0.5"
              value={Math.min(clipLength, maxClipLength)}
              onChange={handleClipLengthChange}
              disabled={busy || !videoSeconds}
            />
            <div className={styles.rangeEnds}><span>1 sec</span><span>Max 10 sec</span></div>
          </div>

          <button
            className={styles.createButton}
            type="button"
            onClick={createSticker}
            disabled={busy || !croppedAreaPixels || cropInteractionActive}
          >
            {busy ? (
              <>
                <span className={styles.spinner} />
                Creating your sticker…
              </>
            ) : (
              <>
                Create sound sticker <span aria-hidden="true">→</span>
              </>
            )}
          </button>

          {busy && (
            <div className={styles.progressWrap} role="status" aria-live="polite">
              <div className={styles.progressTrack}>
                <div className={styles.progressBar} style={{ width: `${progress}%` }} />
              </div>
              <div className={styles.progressText}>
                <span>{status}</span>
                <span>{progress}%</span>
              </div>
            </div>
          )}
          {error && <p className={styles.errorMessage} role="alert">{error}</p>}
        </section>}

        {videoUrl && <section
          ref={sendStepRef}
          id="workflow-send"
          data-workflow-step="send"
          className={`${styles.panel} ${styles.editor}`}
          aria-label="Send sticker"
        >
          <div className={styles.sectionHeading}>
            <div>
              <h2 className={styles.sectionTitle}>Send your sticker</h2>
              <p className={styles.sectionDescription}>Preview, send to WhatsApp, or download the files</p>
            </div>
          </div>
          <div className={styles.previewTop}>
            <span>{outputUrl ? "Sticker preview" : "Your finished sticker"}</span>
            <span className={styles.previewDuration}>{Math.min(clipLength, maxClipLength).toFixed(1)}s</span>
          </div>
          <div className={styles.previewStage}>
            {outputUrl ? (
              <Image
                className={styles.stickerPreview}
                src={outputUrl}
                alt="Animated WebP sticker preview"
                width={512}
                height={512}
                unoptimized
              />
            ) : (
              <div className={styles.previewPlaceholder}>
                <div className={styles.placeholderSticker}>
                  <span>♫</span>
                </div>
                <p className={styles.previewPlaceholderText}>
                  Create the sticker to unlock sending and downloads
                </p>
              </div>
            )}
          </div>

          {files ? (
            <div className={styles.outputPanel}>
              <div className={styles.outputHeader}>
                <span className={styles.successCheck}>✓</span>
                <div className={styles.outputHeaderCopy}>
                  <strong className={styles.outputTitle}>Ready to send</strong>
                  <small className={styles.outputSubtitle}>Visual sticker and sound track</small>
                </div>
              </div>
              {audioUrl && (
                <>
                  <audio
                    className={styles.audioPreview}
                    controls
                    preload="metadata"
                    src={audioUrl}
                    aria-label="Preview sticker audio"
                  />
                  <small className={styles.audioNote}>Preview of the sticker audio track</small>
                </>
              )}
              <div className={styles.extensionDelivery}>
                <p className={styles.extensionStatus} role="status">
                  {extensionStatus === "checking"
                    ? "Checking for the WhatsApp sender extension…"
                    : extensionStatus === "connected"
                      ? "WhatsApp sender extension connected"
                      : "Extension not detected. Load or reload it, then refresh this page."}
                </p>
                <button
                  className={styles.extensionButton}
                  type="button"
                  onClick={sendToWhatsApp}
                  disabled={sending || extensionStatus !== "connected"}
                  aria-busy={sending}
                >
                  {sending && <span className={styles.sendSpinner} aria-hidden="true" />}
                  <span>Send to my WhatsApp</span>
                </button>
                {sendStatus && (
                  <p
                    className={
                      sendStatus.startsWith("Could not")
                        ? styles.errorMessage
                        : styles.sendSuccess
                    }
                    role="status"
                  >
                    {sendStatus}
                  </p>
                )}
              </div>
              <div className={styles.outputActions}>
                <button
                  className={styles.downloadButton}
                  type="button"
                  onClick={() => saveBlob(files.zip, `${files.stickerName}.zip`)}
                >
                  Download paired files (.zip) <span aria-hidden="true">↓</span>
                </button>
                <button
                  className={styles.editOutputButton}
                  type="button"
                  onClick={() => {
                    clearGeneratedOutput();
                    scrollToStep("create");
                  }}
                >
                  Edit crop &amp; timing
                </button>
              </div>
              <details className={styles.individualDownloads}>
                <summary className={styles.individualDownloadsSummary}>
                  <span>Separate files</span>
                  <span className="flex shrink-0 items-center gap-2">
                    WEBP + OGG
                    <svg aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" viewBox="0 0 16 16" fill="none">
                      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
                    </svg>
                  </span>
                </summary>
                <div className={styles.outputFiles}>
                  <button
                    className={`${styles.outputFile} group`}
                    type="button"
                    aria-label={`Download ${files.stickerName} animated WebP sticker`}
                    onClick={() => saveBlob(files.webp, `${files.stickerName}.webp`)}
                  >
                    <span className={styles.outputFileTop}>
                      <span className={styles.outputFileType}>WEBP</span>
                      <svg className={styles.outputFileArrow} aria-hidden="true" viewBox="0 0 16 16" fill="none">
                        <path d="M8 2.5v8m0 0 3-3m-3 3-3-3M3 12.5v1h10v-1" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
                      </svg>
                    </span>
                    <strong className={styles.outputFileName}>Sticker</strong>
                    <small className={styles.outputFileSize}>{formatBytes(files.webp.size)}</small>
                  </button>
                  <button
                    className={`${styles.outputFile} group`}
                    type="button"
                    aria-label={`Download ${files.stickerName} Ogg Opus audio`}
                    onClick={() => saveBlob(files.ogg, `${files.stickerName}.ogg`)}
                  >
                    <span className={styles.outputFileTop}>
                      <span className={styles.outputFileType}>OGG</span>
                      <svg className={styles.outputFileArrow} aria-hidden="true" viewBox="0 0 16 16" fill="none">
                        <path d="M8 2.5v8m0 0 3-3m-3 3-3-3M3 12.5v1h10v-1" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
                      </svg>
                    </span>
                    <strong className={styles.outputFileName}>Audio</strong>
                    <small className={styles.outputFileSize}>{formatBytes(files.ogg.size)}</small>
                  </button>
                </div>
              </details>
              <p className={styles.outputNote}>
                The 500 KB limit applies to the animated WebP only; it does not cap audio.
              </p>
            </div>
          ) : (
            <div className={`${styles.previewTip} ${styles.tipCard}`}>
              <span className={styles.tipIcon}>✦</span>
              <div>
                <strong className={styles.tipText}>Ready when you are</strong>
                <p className={styles.tipDescription}>Create your sticker in the previous step. This section will take you to sending and downloads.</p>
              </div>
            </div>
          )}
        </section>}
      </section>

      <dialog
        ref={extensionGuideDialogRef}
        id="extension-guide-dialog"
        className={styles.extensionGuideDialog}
        aria-labelledby="extension-guide-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.currentTarget.close();
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className={styles.extensionGuideDialogContent}>
          <div className={styles.extensionGuideDialogHeader}>
            <div>
              <p className={styles.extensionGuideEyebrow}>One-time setup</p>
              <h2 className={styles.extensionGuideDialogTitle} id="extension-guide-title">
                Install the WhatsApp sender
              </h2>
              <p className={styles.extensionGuideDialogDescription}>
                Load the Chrome extension once. Then use Sticker Lab to send your finished sticker to yourself.
              </p>
            </div>
            <button
              className={styles.extensionGuideClose}
              type="button"
              onClick={() => extensionGuideDialogRef.current?.close()}
              aria-label="Close extension setup guide"
            >
              <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16" fill="none">
                <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
              </svg>
            </button>
          </div>

          <a
            className={styles.extensionGuideDownload}
            href="https://files.catbox.moe/5b01pq.zip"
            target="_blank"
            rel="noopener noreferrer"
          >
            Download extension ZIP <span aria-hidden="true">↗</span>
          </a>

          <ol className={styles.extensionGuideSteps}>
            <li className={styles.extensionGuideStep}>
              <span className={styles.extensionGuideStepNumber}>1</span>
              <p className={styles.extensionGuideStepText}>
                <strong className={styles.extensionGuideStepTitle}>Download and extract.</strong>
                Unzip the download into a folder you plan to keep.
              </p>
            </li>
            <li className={styles.extensionGuideStep}>
              <span className={styles.extensionGuideStepNumber}>2</span>
              <p className={styles.extensionGuideStepText}>
                <strong className={styles.extensionGuideStepTitle}>Open Chrome extensions.</strong>
                Enter <code className="rounded bg-surface-raised px-1.5 py-0.5 text-foreground">chrome://extensions</code> in Chrome and turn on Developer mode.
              </p>
            </li>
            <li className={styles.extensionGuideStep}>
              <span className={styles.extensionGuideStepNumber}>3</span>
              <p className={styles.extensionGuideStepText}>
                <strong className={styles.extensionGuideStepTitle}>Load the unpacked extension.</strong>
                Click <strong className="font-medium text-foreground">Load unpacked</strong> and choose the extracted folder containing <code className="rounded bg-surface-raised px-1.5 py-0.5 text-foreground">manifest.json</code>.
              </p>
            </li>
            <li className={styles.extensionGuideStep}>
              <span className={styles.extensionGuideStepNumber}>4</span>
              <p className={styles.extensionGuideStepText}>
                <strong className={styles.extensionGuideStepTitle}>Connect WhatsApp Web.</strong>
                Sign in at WhatsApp Web, then refresh Sticker Lab.
              </p>
            </li>
            <li className={styles.extensionGuideStep}>
              <span className={styles.extensionGuideStepNumber}>5</span>
              <p className={styles.extensionGuideStepText}>
                <strong className={styles.extensionGuideStepTitle}>Send your sticker.</strong>
                Create a sticker and select <strong className="font-medium text-foreground">Send to my WhatsApp</strong>. The extension sends it to your Message Yourself chat.
              </p>
            </li>
          </ol>

          <p className={styles.extensionGuideNote}>
            Keep the extracted extension folder in the same location. Moving or deleting it can disable the unpacked extension.
          </p>
        </div>
      </dialog>

    </main>
  );
}
