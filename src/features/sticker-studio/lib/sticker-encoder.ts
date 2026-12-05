import JSZip from "jszip";
import type { FFmpeg } from "@ffmpeg/ffmpeg";
import {
  CORE_VERSION,
  MAX_STICKER_BYTES,
  STICKER_FILE_NAME,
  WEBP_ENCODING_PROFILES,
} from "../constants";
import { extensionFor, getSquareCropFilter } from "../utils";
import type {
  StickerEncodingCallbacks,
  StickerEncodingOptions,
  StickerEncodingResult,
} from "../types";

export class StickerEncoder {
  private ffmpeg: FFmpeg | null = null;

  dispose() {
    this.ffmpeg?.terminate();
    this.ffmpeg = null;
  }

  private async getFFmpeg(onStatus: StickerEncodingCallbacks["onStatus"]) {
    if (this.ffmpeg?.loaded) return this.ffmpeg;

    onStatus("Loading FFmpeg in your browser…");
    // Keep FFmpeg out of the initial client bundle until encoding is requested.
    const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
      import("@ffmpeg/ffmpeg"),
      import("@ffmpeg/util"),
    ]);
    const ffmpeg = new FFmpeg();
    const baseUrl = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE_VERSION}/dist/esm`;

    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseUrl}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${baseUrl}/ffmpeg-core.wasm`, "application/wasm"),
    });

    this.ffmpeg = ffmpeg;
    return ffmpeg;
  }

  async create(
    options: StickerEncodingOptions,
    callbacks: StickerEncodingCallbacks,
  ): Promise<StickerEncodingResult> {
    const ffmpeg = await this.getFFmpeg(callbacks.onStatus);
    const {
      audioFile,
      cropAreaPixels,
      durationSeconds,
      startSeconds,
      videoDimensions,
      videoFile,
    } = options;
    const stickerFileName = STICKER_FILE_NAME;
    const cropFilter = getSquareCropFilter(
      cropAreaPixels,
      videoDimensions.width,
      videoDimensions.height,
    );
    const inputName = `source${extensionFor(videoFile)}`;
    const audioName = audioFile ? `sound${extensionFor(audioFile)}` : inputName;
    const filesToClean = new Set([
      inputName,
      audioName,
      "sticker.webp",
      "sticker.ogg",
      "preview.mp3",
    ]);
    const progressListener = ({ progress }: { progress: number }) => {
      callbacks.onProgress(progress);
    };

    ffmpeg.on("progress", progressListener);
    let generatedFiles: StickerEncodingResult["files"] | null = null;
    let generatedPreview: Blob | null = null;
    try {
      callbacks.onStatus("Preparing your video…");
      await ffmpeg.writeFile(inputName, new Uint8Array(await videoFile.arrayBuffer()));
      if (audioFile) {
        await ffmpeg.writeFile(audioName, new Uint8Array(await audioFile.arrayBuffer()));
      }

      callbacks.onStatus("Encoding the Ogg Opus audio…");
      const audioExit = await ffmpeg.exec([
        "-ss",
        startSeconds.toFixed(2),
        "-t",
        durationSeconds.toFixed(2),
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

      const oggBytes = new Uint8Array(oggData.length);
      oggBytes.set(oggData);
      const ogg = new Blob([oggBytes.buffer], { type: "audio/ogg; codecs=opus" });
      if (ogg.size >= MAX_STICKER_BYTES) {
        throw new Error(
          "The audio track alone is too large for the 500 KB sticker limit. Choose a shorter clip.",
        );
      }

      const readme =
        "Sound sticker assets\n\n" +
        `${stickerFileName}.webp is the visual sticker. ${stickerFileName}.ogg is its Opus audio track.\n` +
        "The animated WebP and Opus audio together stay within the 500 KB sticker limit.\n" +
        "This ZIP contains the paired assets; it is not itself a WhatsApp-importable sticker pack.\n";
      const packageEstimate = new JSZip();
      packageEstimate.file(`${stickerFileName}.webp`, new Blob([]));
      packageEstimate.file(`${stickerFileName}.ogg`, ogg);
      packageEstimate.file("README.txt", readme);
      // Reserve archive metadata and README bytes before budgeting the WebP.
      const packageOverhead = (await packageEstimate.generateAsync({
        type: "blob",
        compression: "STORE",
      })).size - ogg.size;
      const webpBudget = MAX_STICKER_BYTES - ogg.size - packageOverhead;
      if (webpBudget <= 0) {
        throw new Error(
          "The audio track leaves no room for the sticker image within the 500 KB limit.",
        );
      }

      let stickerSize = 0;
      let webpData: Uint8Array | null = null;
      for (const profile of WEBP_ENCODING_PROFILES) {
        callbacks.onStatus(
          `Encoding animated WebP (${profile.fps} fps, quality ${profile.quality})…`,
        );
        const stickerExit = await ffmpeg.exec([
          "-ss",
          startSeconds.toFixed(2),
          "-t",
          durationSeconds.toFixed(2),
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
        if (stickerSize <= webpBudget) break;
      }
      if (stickerSize > webpBudget) {
        throw new Error(
          "This video and audio could not fit within 500 KB together. Try a shorter clip or one with less motion.",
        );
      }
      if (!webpData) {
        throw new Error("FFmpeg did not return an animated WebP sticker.");
      }

      const webpBytes = new Uint8Array(webpData.length);
      webpBytes.set(webpData);
      const webp = new Blob([webpBytes.buffer], { type: "image/webp" });

      let preview = ogg;
      const audio = document.createElement("audio");
      if (audio.canPlayType('audio/ogg; codecs="opus"') === "") {
        callbacks.onStatus("Preparing browser audio preview…");
        const previewExit = await ffmpeg.exec([
          "-ss",
          startSeconds.toFixed(2),
          "-t",
          durationSeconds.toFixed(2),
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

      if (webp.size + ogg.size > MAX_STICKER_BYTES) {
        throw new Error("The sticker image and audio together exceed 500 KB.");
      }

      const zip = new JSZip();
      zip.file(`${stickerFileName}.webp`, webp);
      zip.file(`${stickerFileName}.ogg`, ogg);
      zip.file("README.txt", readme);
      const zipBlob = await zip.generateAsync({
        type: "blob",
        compression: "STORE",
      });
      if (zipBlob.size > MAX_STICKER_BYTES) {
        throw new Error("The sticker package exceeds 500 KB. Try a shorter clip.");
      }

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
    return { files: generatedFiles, preview: generatedPreview };
  }
}
