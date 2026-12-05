import type { Area } from "react-easy-crop";
import type { ExtensionMessage } from "./types";

export function getSquareCropFilter(area: Area, sourceWidth: number, sourceHeight: number) {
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

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extensionFor(file: File) {
  const extension = file.name.match(/\.[a-zA-Z0-9]{1,8}$/)?.[0].toLowerCase();
  return extension || (file.type.startsWith("audio/") ? ".audio" : ".video");
}

export function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = error.message;
    if (typeof message === "string") return message;
  }
  return "An unknown error occurred while creating the sticker.";
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function isExtensionMessage(value: unknown): value is ExtensionMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string"
  );
}

export async function blobToBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}
