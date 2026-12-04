"use client";

import JSZip from "jszip";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { FFmpeg } from "@ffmpeg/ffmpeg";

const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_CLIP_SECONDS = 10;
const MAX_WEBP_BYTES = 480_000;
const CORE_VERSION = "0.12.10";
const WEBP_ENCODING_PROFILES = [
  { fps: 15, quality: 65 },
  { fps: 12, quality: 55 },
  { fps: 10, quality: 45 },
  { fps: 8, quality: 35 },
  { fps: 6, quality: 25 },
];

const styles = {
  page: "mx-auto min-h-svh w-[calc(100%-3rem)] max-w-[73.75rem] py-7 max-[760px]:w-[calc(100%-2rem)] max-[760px]:py-5 max-[430px]:w-[calc(100%-1.5rem)]",
  topbar: "flex items-center justify-between",
  brand: "flex items-center gap-2.5 text-base font-bold tracking-[-0.0375em] max-[430px]:gap-2 max-[430px]:text-sm",
  brandMark: "grid size-[2.125rem] shrink-0 place-items-center rounded-[0.6875rem] border border-green/45 bg-green text-[1.4375rem] font-black leading-none text-[#11170b] shadow-[0_0.3125rem_1.25rem_rgb(186_247_122_/_0.14)] max-[430px]:size-[1.875rem] max-[430px]:text-xl",
  brandAccent: "text-green",
  localBadge: "inline-flex items-center gap-2 rounded-full border border-[#303a32] bg-[rgb(18_24_19_/_0.72)] px-3 py-2 text-[0.6875rem] text-[#b2bdb3] max-[430px]:gap-1.5 max-[430px]:px-2 max-[430px]:text-[0.625rem]",
  statusDot: "inline-block size-[0.4375rem] shrink-0 rounded-full bg-green shadow-[0_0_0.625rem_rgb(183_243_107_/_0.55)]",
  hero: "mx-auto mt-[3.6875rem] mb-[2.375rem] max-w-[45rem] text-center max-[760px]:mt-12 max-[760px]:mb-7 max-[430px]:mt-10",
  eyebrow: "mb-[1.125rem] inline-flex items-center gap-2 text-[0.625rem] font-extrabold tracking-[0.10625em] text-green uppercase",
  soundIcon: "text-base",
  heroTitle: "text-[clamp(2.875rem,6.4vw,4.5rem)] leading-[0.98] tracking-[-0.0625em] font-extrabold text-balance max-[760px]:tracking-[-0.0417em] max-[430px]:text-[clamp(2.5625rem,12vw,3.375rem)] max-[430px]:tracking-[-0.0417em]",
  heroAccent: "text-green",
  heroText: "mx-auto mt-5 max-w-[29.375rem] text-sm leading-[1.75] text-muted max-[430px]:max-w-[21.25rem] max-[430px]:text-[0.8125rem]",
  studio: "grid grid-cols-[minmax(0,1.08fr)_minmax(21.25rem,0.92fr)] items-start gap-5 max-[760px]:grid-cols-1 max-[760px]:gap-4",
  panel: "rounded-[1.3125rem] border border-[#2a342c] bg-linear-to-br from-[#151b16] to-[#0f1310] shadow-[0_1.125rem_3.4375rem_rgb(0_0_0_/_0.18)]",
  editor: "p-[1.8125rem] max-[760px]:p-6 max-[430px]:p-4",
  previewPanel: "sticky top-6 p-[1.375rem] max-[760px]:static max-[760px]:row-start-1 max-[760px]:p-6 max-[430px]:p-4",
  sectionHeading: "flex items-center gap-[0.8125rem]",
  sectionHeadingSecondary: "mt-[1.625rem] flex items-center gap-[0.8125rem] border-t border-[#364137]/70 pt-[1.375rem]",
  step: "grid size-[2.125rem] shrink-0 place-items-center rounded-[0.6875rem] border border-[#394833] bg-linear-to-br from-[#1d2918] to-[#151d13] text-[0.625rem] font-extrabold text-green",
  sectionTitle: "text-[0.9375rem] font-bold tracking-[-0.0125rem]",
  sectionDescription: "mt-1 text-xs text-muted",
  hiddenInput: "hidden",
  dropzone: "mt-5 flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-[0.9375rem] border border-dashed border-[#465443] bg-[radial-gradient(ellipse_at_50%_0%,rgb(186_247_122_/_0.055),transparent_66%),#141a15] px-4 text-inherit transition duration-150 ease-out hover:border-green hover:bg-[#171e17] active:scale-[0.995]",
  uploadIcon: "mb-1 grid size-[2.625rem] place-items-center rounded-[0.8125rem] border border-[#414f3e] bg-green/5 text-[1.4375rem] text-green",
  dropTitle: "text-sm font-bold",
  dropSub: "text-[0.6875rem] text-muted",
  fileCard: "mt-5 flex items-center gap-[0.6875rem] rounded-[0.875rem] border border-border bg-[#151b16] p-[0.8125rem]",
  fileIcon: "grid size-[2.1875rem] shrink-0 place-items-center rounded-[0.625rem] bg-[#222b1d] text-xs text-green",
  audioFileIcon: "bg-[#211f36] text-lg text-[#a6a0ff]",
  fileDetails: "flex min-w-0 flex-1 flex-col items-start gap-1",
  fileName: "max-w-full truncate text-xs font-semibold",
  fileMeta: "text-[0.6875rem] text-muted",
  removeButton: "grid size-8 shrink-0 place-items-center rounded-[0.5625rem] border-0 bg-transparent text-[1.3125rem] text-[#9da69f] transition-colors hover:bg-[#281918] hover:text-danger",
  audioPicker: "mt-4 flex w-full items-center gap-[0.6875rem] rounded-[0.875rem] border border-border bg-[#151b16] p-[0.8125rem] text-left transition-colors hover:border-[#53654c] hover:bg-[#192119] disabled:cursor-not-allowed disabled:opacity-55",
  audioPickerIcon: "grid size-[2.1875rem] shrink-0 place-items-center rounded-[0.625rem] bg-[#222b1d] text-lg text-green",
  audioPickerCopy: "flex min-w-0 flex-1 flex-col gap-1",
  audioPickerTitle: "text-xs font-semibold",
  audioPickerMeta: "text-[0.6875rem] text-muted",
  optional: "text-[0.5rem] font-bold tracking-[0.1em] text-[#778078]",
  trimSection: "mt-0",
  trimControls: "mt-[1.1875rem] ms-[2.9375rem] max-[430px]:ms-0",
  rangeLabel: "mt-3 flex items-center justify-between text-[0.6875rem] text-[#c3cbc5]",
  rangeValue: "font-bold text-green",
  range: "mt-2.5 h-1 w-full cursor-pointer accent-green disabled:cursor-wait",
  rangeEnds: "mt-1.5 flex items-center justify-between text-[0.625rem] text-[#98a398]",
  createButton: "mt-7 flex min-h-[3.375rem] w-full items-center justify-center gap-3 rounded-[0.8125rem] bg-green px-4 text-[0.8125rem] font-extrabold text-[#11170b] shadow-[0_0.5rem_1.5rem_rgb(186_247_122_/_0.12)] transition duration-150 hover:-translate-y-px hover:bg-[#c8ff85] hover:shadow-[0_0.6875rem_1.75rem_rgb(186_247_122_/_0.2)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
  spinner: "size-3.5 animate-spin rounded-full border-2 border-[#11170b]/25 border-t-[#11170b]",
  progressWrap: "mt-3",
  progressTrack: "h-1.5 overflow-hidden rounded-full bg-[#2a302b]",
  progressBar: "h-full rounded-full bg-green transition-[width] duration-200",
  progressText: "mt-2 flex items-center justify-between gap-2 text-[0.6875rem] text-muted",
  errorMessage: "mt-3 rounded-[0.6875rem] border border-[#53302d] bg-[#211514] px-3 py-2.5 text-xs leading-[1.45] text-[#ffaaa1]",
  previewTop: "flex items-center justify-between text-[0.625rem] font-extrabold tracking-[0.075em] text-[#a2ada3]",
  previewDuration: "rounded-md bg-[#202b1b] px-2 py-1 text-[0.625rem] text-green tracking-normal",
  previewStage: "relative mx-auto mt-5 grid aspect-square w-[min(100%,21.25rem)] place-items-center overflow-hidden rounded-[1.25rem] border border-[#303a32] bg-[#111411] shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.015),0_0.75rem_1.875rem_rgb(0_0_0_/_0.16)] [background-image:linear-gradient(45deg,#151916_25%,transparent_25%),linear-gradient(-45deg,#151916_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#151916_75%),linear-gradient(-45deg,transparent_75%,#151916_75%)] [background-position:0_0,0_0.4375rem,0.4375rem_-0.4375rem,-0.4375rem_0] [background-size:0.875rem_0.875rem] max-[760px]:w-[min(100%,22.5rem)]",
  stickerPreview: "size-full object-cover",
  previewPlaceholder: "flex flex-col items-center gap-3",
  placeholderSticker: "grid size-[8.25rem] rotate-[-5deg] place-items-center rounded-[2.5rem] border-4 border-[#f1f3eb] bg-linear-to-br from-[#c0f581] to-[#6ea73d] text-[3.875rem] shadow-[0_1.125rem_2.75rem_rgb(132_197_76_/_0.22)]",
  previewPlaceholderText: "text-[0.6875rem] text-[#a3aea4]",
  previewSound: "absolute right-3 bottom-3 grid size-[1.875rem] place-items-center rounded-full border border-white/30 bg-[rgb(15_19_15_/_0.72)] text-[0.9375rem] text-white backdrop-blur-lg",
  previewCaption: "mt-[1.0625rem] flex items-center gap-[0.5625rem]",
  previewAvatar: "grid size-[1.8125rem] shrink-0 place-items-center rounded-full bg-[#9dd75d] text-[0.6875rem] font-extrabold text-[#202718]",
  previewCaptionCopy: "min-w-0 flex-1",
  previewCaptionTitle: "text-[0.6875rem] font-semibold",
  previewCaptionMeta: "mt-[3px] text-[0.625rem] text-muted",
  previewTime: "mt-0.5 self-start text-[0.625rem] text-muted",
  previewTip: "mt-5 rounded-[0.875rem] border border-[#354332] bg-linear-to-br from-[#1b2518]/80 to-[#131912]/90",
  tipCard: "flex gap-3 p-[0.9375rem]",
  tipIcon: "text-base text-green",
  tipText: "text-[0.6875rem] font-semibold",
  tipDescription: "mt-1 text-[0.6875rem] leading-[1.45] text-[#b0bcae]",
  outputPanel: "mt-5 rounded-[0.875rem] border border-[#354332] bg-linear-to-br from-[#1b2518]/80 to-[#131912]/90 p-[0.9375rem]",
  outputHeader: "flex items-center gap-2.5",
  successCheck: "grid size-[1.8125rem] shrink-0 place-items-center rounded-full bg-green text-xs font-black text-[#13200b]",
  outputHeaderCopy: "flex flex-col gap-[3px]",
  outputTitle: "text-[0.6875rem] font-semibold",
  outputSubtitle: "text-[0.625rem] text-muted",
  audioPreview: "mt-3 block h-[2.375rem] w-full accent-green",
  audioNote: "mt-2 block text-[0.625rem] text-muted",
  extensionDelivery: "mt-3",
  extensionStatus: "text-[0.6875rem] leading-[1.45] text-[#a7b49f]",
  downloadButton: "mt-[0.5625rem] flex w-full items-center justify-between rounded-[0.625rem] bg-green p-3 text-[0.6875rem] font-extrabold text-[#17200f] transition hover:-translate-y-px hover:bg-[#c8ff85] disabled:cursor-not-allowed disabled:opacity-55",
  extensionButton: "justify-center",
  sendSuccess: "mt-2 text-[0.6875rem] leading-[1.45] text-[#8ee6a1]",
  extensionNote: "mt-2 block text-[0.625rem] text-[#a0aca1]",
  outputFiles: "mt-3 flex items-center gap-2",
  outputFile: "flex min-w-0 flex-1 flex-col items-start gap-1 rounded-[0.6875rem] border border-[#30392e] bg-[#1a2117] p-[0.6875rem] text-left transition hover:-translate-y-px hover:border-green hover:bg-[#20291b]",
  outputFileType: "text-[0.5rem] font-extrabold tracking-[0.0875em] text-green",
  outputFileName: "text-[0.6875rem] font-semibold",
  outputFileSize: "text-[0.625rem] text-muted",
  outputNote: "mt-2 text-[0.625rem] leading-normal text-[#a0aca1]",
  footer: "mt-8 flex items-center justify-between text-[0.6875rem] text-[#98a398] max-[430px]:items-start max-[430px]:flex-col max-[430px]:gap-2.5",
  footerMeta: "flex items-center gap-2",
} as const;

type StickerFiles = {
  webp: Blob;
  ogg: Blob;
  zip: Blob;
};

type ExtensionMessage = Record<string, unknown> & { type: string };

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
  const sendRequestRef = useRef<string | null>(null);
  const sendTimeoutRef = useRef<number | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [videoSeconds, setVideoSeconds] = useState(0);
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
    setClipStart(0);
    setClipLength(5);
    setOutputUrl(null);
    setAudioUrl(null);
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
  }

  function removeVideo() {
    setVideoUrl(null);
    setVideoFile(null);
    setVideoSeconds(0);
    setClipStart(0);
    setFiles(null);
    setAudioUrl(null);
    setOutputUrl(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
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

    setBusy(true);
    setError("");
    setSendStatus("");
    setProgress(0);
    setFiles(null);
    setOutputUrl(null);
    setAudioUrl(null);

    try {
      const ffmpeg = await getFFmpeg();
      const inputName = `source${extensionFor(videoFile)}`;
      const audioName = audioFile ? `sound${extensionFor(audioFile)}` : inputName;
      const duration = Math.min(clipLength, maxClipLength);
      const start = Math.min(clipStart, maxStart);
      const progressListener = ({ progress: current }: { progress: number }) => {
        setProgress(Math.max(0, Math.min(100, Math.round(current * 100))));
      };

      ffmpeg.on("progress", progressListener);
      try {
        setStatus("Preparing your video…");
        await ffmpeg.writeFile(inputName, new Uint8Array(await videoFile.arrayBuffer()));
        if (audioFile) {
          await ffmpeg.writeFile(audioName, new Uint8Array(await audioFile.arrayBuffer()));
        }

        let stickerSize = 0;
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
            `fps=${profile.fps},scale=512:512:force_original_aspect_ratio=increase,crop=512:512,setsar=1`,
            "-an",
            "-c:v",
            "libwebp_anim",
            "-loop",
            "0",
            "-q:v",
            String(profile.quality),
            "-compression_level",
            "4",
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
          stickerSize = encodedSticker.length;
          if (stickerSize <= MAX_WEBP_BYTES) break;
        }
        if (stickerSize > MAX_WEBP_BYTES) {
          throw new Error(
            "This clip could not be compressed below 480 KB. Try a shorter clip or one with less motion.",
          );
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

        const webpData = await ffmpeg.readFile("sticker.webp");
        const oggData = await ffmpeg.readFile("sticker.ogg");
        const previewData = await ffmpeg.readFile("preview.mp3");
        if (
          typeof webpData === "string" ||
          typeof oggData === "string" ||
          typeof previewData === "string"
        ) {
          throw new Error("FFmpeg returned an unexpected output format.");
        }

        const webpBytes = new Uint8Array(webpData.length);
        const oggBytes = new Uint8Array(oggData.length);
        const previewBytes = new Uint8Array(previewData.length);
        webpBytes.set(webpData);
        oggBytes.set(oggData);
        previewBytes.set(previewData);
        const webp = new Blob([webpBytes.buffer], { type: "image/webp" });
        const ogg = new Blob([oggBytes.buffer], { type: "audio/ogg; codecs=opus" });
        const preview = new Blob([previewBytes.buffer], { type: "audio/mpeg" });
        const zip = new JSZip();
        zip.file("sticker.webp", webp);
        zip.file("sticker.ogg", ogg);
        zip.file(
          "README.txt",
          "Sound sticker assets\n\n" +
            "sticker.webp is the visual sticker. sticker.ogg is its Opus audio track.\n" +
            "WhatsApp links these as a sound sticker when sent through a compatible sound-sticker flow.\n" +
            "The animated WebP is kept below 480 KB for WhatsApp compatibility.\n" +
            "This ZIP contains the paired assets; it is not itself a WhatsApp-importable sticker pack.\n",
        );
        const zipBlob = await zip.generateAsync({ type: "blob" });

        setFiles({ webp, ogg, zip: zipBlob });
        setOutputUrl(URL.createObjectURL(webp));
        setAudioUrl(URL.createObjectURL(preview));
        setProgress(100);
        setStatus("Your sticker assets are ready.");
      } finally {
        ffmpeg.off("progress", progressListener);
      }
    } catch (caught) {
      setStatus("");
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <Link className={styles.brand} href="/" aria-label="Sticker Lab home">
          <span className={styles.brandMark}>s</span>
          <span>sticker<span className={styles.brandAccent}>lab</span></span>
        </Link>
        <div className={styles.localBadge}>
          <span className={styles.statusDot} />
          Files stay on your device
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.eyebrow}>
          <span className={styles.soundIcon}>♫</span>
          SOUND STICKER STUDIO
        </div>
        <h1 className={styles.heroTitle}>
          Make a sticker<br />
          <span className={styles.heroAccent}>that says more.</span>
        </h1>
        <p className={styles.heroText}>
          Turn a short video into a WhatsApp-ready animated sticker and Opus sound.
          Your media is processed in your browser.
        </p>
      </section>

      <section className={styles.studio} aria-label="Sticker maker">
        <div className={`${styles.panel} ${styles.editor}`}>
          <div className={styles.sectionHeading}>
            <span className={styles.step}>01</span>
            <div>
              <h2 className={styles.sectionTitle}>Add your clip</h2>
              <p className={styles.sectionDescription}>Choose a video up to 100 MB</p>
            </div>
          </div>

          <input
            ref={videoInputRef}
            className={styles.hiddenInput}
            type="file"
            accept="video/*"
            onChange={chooseVideo}
          />
          {!videoFile ? (
            <button
              className={styles.dropzone}
              onClick={() => videoInputRef.current?.click()}
              type="button"
            >
              <span className={styles.uploadIcon} aria-hidden="true">↑</span>
              <span className={styles.dropTitle}>Drop a video here</span>
              <span className={styles.dropSub}>or browse files · MP4, MOV, WebM</span>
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
              <button className={styles.removeButton} onClick={removeVideo} type="button" aria-label="Remove video">
                ×
              </button>
            </div>
          )}

          <div className={styles.sectionHeadingSecondary}>
            <span className={styles.step}>02</span>
            <div>
              <h2 className={styles.sectionTitle}>Choose the sound</h2>
              <p className={styles.sectionDescription}>Use the clip audio or add a separate track</p>
            </div>
          </div>

          <input
            ref={audioInputRef}
            className={styles.hiddenInput}
            type="file"
            accept="audio/*,.opus"
            onChange={chooseAudio}
          />
          {audioFile ? (
            <div className={styles.fileCard}>
              <div className={`${styles.fileIcon} ${styles.audioFileIcon}`}>♫</div>
              <div className={styles.fileDetails}>
                <strong className={styles.fileName}>{audioFile.name}</strong>
                <span className={styles.fileMeta}>{formatBytes(audioFile.size)} · Separate audio track</span>
              </div>
              <button className={styles.removeButton} onClick={removeAudio} type="button" aria-label="Remove audio">
                ×
              </button>
            </div>
          ) : (
            <button
              className={styles.audioPicker}
              onClick={() => audioInputRef.current?.click()}
              type="button"
              disabled={!videoFile}
            >
              <span className={styles.audioPickerIcon}>♫</span>
              <span className={styles.audioPickerCopy}>
                <strong className={styles.audioPickerTitle}>Add a different audio file</strong>
                <small className={styles.audioPickerMeta}>MP3, WAV, M4A, OGG, or Opus</small>
              </span>
              <span className={styles.optional}>OPTIONAL</span>
            </button>
          )}

          {videoFile && (
            <div className={styles.trimSection}>
              <div className={styles.sectionHeadingSecondary}>
                <span className={styles.step}>03</span>
                <div>
                <h2 className={styles.sectionTitle}>Trim your sticker</h2>
                <p className={styles.sectionDescription}>Sound stickers work best as short reactions</p>
                </div>
              </div>
              <div className={styles.trimControls}>
                <label className={styles.rangeLabel} htmlFor="clip-start">
                  <span>Start time</span>
                  <span className={styles.rangeValue}>{clipStart.toFixed(1)}s</span>
                </label>
                <input
                  id="clip-start"
                  className={styles.range}
                  type="range"
                  min="0"
                  max={maxStart.toFixed(1)}
                  step="0.1"
                  value={Math.min(clipStart, maxStart)}
                  onChange={(event) => setClipStart(Number(event.target.value))}
                  disabled={!videoSeconds}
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
                  onChange={(event) => setClipLength(Number(event.target.value))}
                />
                <div className={styles.rangeEnds}><span>1 sec</span><span>Max 10 sec</span></div>
              </div>
            </div>
          )}

          <button
            className={styles.createButton}
            type="button"
            onClick={createSticker}
            disabled={busy || !videoFile}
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
        </div>

        <aside className={`${styles.panel} ${styles.previewPanel}`}>
          <div className={styles.previewTop}>
            <span>LIVE PREVIEW</span>
            {videoFile && <span className={styles.previewDuration}>{Math.min(clipLength, maxClipLength).toFixed(1)}s</span>}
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
            ) : videoUrl ? (
              <video
                className={styles.stickerPreview}
                src={videoUrl}
                muted
                loop
                playsInline
                autoPlay
                onLoadedMetadata={(event) => {
                  const duration = Number.isFinite(event.currentTarget.duration)
                    ? event.currentTarget.duration
                    : 0;
                  setVideoSeconds(duration);
                  setClipLength(Math.max(1, Math.min(5, duration || 5, MAX_CLIP_SECONDS)));
                }}
              />
            ) : (
              <div className={styles.previewPlaceholder}>
                <div className={styles.placeholderSticker}>
                  <span>👀</span>
                </div>
                <p className={styles.previewPlaceholderText}>Your sticker appears here</p>
              </div>
            )}
            {files && <span className={styles.previewSound}>♫</span>}
          </div>
          <div className={styles.previewCaption}>
            <span className={styles.previewAvatar}>S</span>
            <div className={styles.previewCaptionCopy}>
              <strong className={styles.previewCaptionTitle}>Sticker preview</strong>
              <p className={styles.previewCaptionMeta}>{files ? "Visual + sound assets ready" : "Your clip, cropped to a square"}</p>
            </div>
            <span className={styles.previewTime}>now</span>
          </div>

          {files ? (
            <div className={styles.outputPanel}>
              <div className={styles.outputHeader}>
                <span className={styles.successCheck}>✓</span>
                <div className={styles.outputHeaderCopy}>
                  <strong className={styles.outputTitle}>Ready to download</strong>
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
                  <small className={styles.audioNote}>MP3 browser preview · OGG Opus is the WhatsApp audio download</small>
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
                  className={`${styles.downloadButton} ${styles.extensionButton}`}
                  type="button"
                  onClick={sendToWhatsApp}
                  disabled={sending || extensionStatus !== "connected"}
                >
                  {sending ? "Sending through extension…" : "Send to my WhatsApp"}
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
                <small className={styles.extensionNote}>Sent only through the installed extension to Message Yourself.</small>
              </div>
              <div className={styles.outputFiles}>
                <button className={styles.outputFile} type="button" onClick={() => saveBlob(files.webp, "sticker.webp")}>
                  <span className={styles.outputFileType}>WEBP</span><strong className={styles.outputFileName}>Sticker</strong><small className={styles.outputFileSize}>{formatBytes(files.webp.size)}</small>
                </button>
                <button className={styles.outputFile} type="button" onClick={() => saveBlob(files.ogg, "sticker.ogg")}>
                  <span className={styles.outputFileType}>OGG</span><strong className={styles.outputFileName}>Audio</strong><small className={styles.outputFileSize}>{formatBytes(files.ogg.size)}</small>
                </button>
              </div>
              <button
                className={styles.downloadButton}
                type="button"
                onClick={() => saveBlob(files.zip, "sound-sticker-assets.zip")}
              >
                Download both files <span aria-hidden="true">↓</span>
              </button>
              <p className={styles.outputNote}>
                Animated WebP is kept under 480 KB. WhatsApp pairs these files when sent through a compatible sound-sticker flow.
              </p>
            </div>
          ) : (
            <div className={`${styles.previewTip} ${styles.tipCard}`}>
              <span className={styles.tipIcon}>✦</span>
              <div>
                <strong className={styles.tipText}>Keep it punchy</strong>
                <p className={styles.tipDescription}>Pick up to 10 seconds. The sound will be encoded as Opus audio.</p>
              </div>
            </div>
          )}
        </aside>
      </section>

      <footer className={styles.footer}>
        <span>Made for expressive chats</span>
        <span className={styles.footerMeta}><span className={styles.statusDot} /> Media stays in your browser</span>
      </footer>
    </main>
  );
}
