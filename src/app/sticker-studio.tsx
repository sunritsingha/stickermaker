"use client";

import JSZip from "jszip";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { FFmpeg } from "@ffmpeg/ffmpeg";
import styles from "./page.module.css";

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
        <h1>Make a sticker<br /><span>that says more.</span></h1>
        <p className={styles.heroText}>
          Turn a short video into a WhatsApp-ready animated sticker and Opus sound.
          Your media is processed in your browser.
        </p>
      </section>

      <section className={styles.studio} aria-label="Sticker maker">
        <div className={styles.editor}>
          <div className={styles.sectionHeading}>
            <span className={styles.step}>01</span>
            <div>
              <h2>Add your clip</h2>
              <p>Choose a video up to 100 MB</p>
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
                <strong>{videoFile.name}</strong>
                <span>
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
              <h2>Choose the sound</h2>
              <p>Use the clip audio or add a separate track</p>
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
                <strong>{audioFile.name}</strong>
                <span>{formatBytes(audioFile.size)} · Separate audio track</span>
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
              <span>
                <strong>Add a different audio file</strong>
                <small>MP3, WAV, M4A, OGG, or Opus</small>
              </span>
              <span className={styles.optional}>OPTIONAL</span>
            </button>
          )}

          {videoFile && (
            <div className={styles.trimSection}>
              <div className={styles.sectionHeadingSecondary}>
                <span className={styles.step}>03</span>
                <div>
                  <h2>Trim your sticker</h2>
                  <p>Sound stickers work best as short reactions</p>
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

        <aside className={styles.previewPanel}>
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
                <p>Your sticker appears here</p>
              </div>
            )}
            {files && <span className={styles.previewSound}>♫</span>}
          </div>
          <div className={styles.previewCaption}>
            <span className={styles.previewAvatar}>S</span>
            <div>
              <strong>Sticker preview</strong>
              <p>{files ? "Visual + sound assets ready" : "Your clip, cropped to a square"}</p>
            </div>
            <span className={styles.previewTime}>now</span>
          </div>

          {files ? (
            <div className={styles.outputPanel}>
              <div className={styles.outputHeader}>
                <span className={styles.successCheck}>✓</span>
                <div>
                  <strong>Ready to download</strong>
                  <small>Visual sticker and sound track</small>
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
                  <small>MP3 browser preview · OGG Opus is the WhatsApp audio download</small>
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
                <small>Sent only through the installed extension to Message Yourself.</small>
              </div>
              <div className={styles.outputFiles}>
                <button type="button" onClick={() => saveBlob(files.webp, "sticker.webp")}>
                  <span>WEBP</span><strong>Sticker</strong><small>{formatBytes(files.webp.size)}</small>
                </button>
                <button type="button" onClick={() => saveBlob(files.ogg, "sticker.ogg")}>
                  <span>OGG</span><strong>Audio</strong><small>{formatBytes(files.ogg.size)}</small>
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
            <div className={styles.tipCard}>
              <span className={styles.tipIcon}>✦</span>
              <div>
                <strong>Keep it punchy</strong>
                <p>Pick up to 10 seconds. The sound will be encoded as Opus audio.</p>
              </div>
            </div>
          )}
        </aside>
      </section>

      <footer className={styles.footer}>
        <span>Made for expressive chats</span>
        <span><span className={styles.statusDot} /> Media stays in your browser</span>
      </footer>
    </main>
  );
}
