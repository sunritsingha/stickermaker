export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_CLIP_SECONDS = 10;
export const MAX_STICKER_BYTES = 500_000;
export const STICKER_FILE_NAME = "sticker";
export const EXTENSION_GUIDE_SEEN_KEY = "stickermaker-extension-guide-seen";
export const CORE_VERSION = "0.12.10";
export const WEBP_ENCODING_PROFILES = [
  { fps: 18, quality: 75 },
  { fps: 16, quality: 70 },
  { fps: 15, quality: 65 },
  { fps: 12, quality: 55 },
  { fps: 10, quality: 45 },
  { fps: 8, quality: 35 },
  { fps: 6, quality: 25 },
] as const;
