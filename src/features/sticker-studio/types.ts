import type { Area } from "react-easy-crop";

export type StickerFiles = {
  stickerName: string;
  webp: Blob;
  ogg: Blob;
  zip: Blob;
};

export type WorkflowStep = "upload" | "create" | "send";

export type ExtensionMessage = Record<string, unknown> & { type: string };

export type ExtensionStatus = "checking" | "connected" | "missing";

export type StickerEncodingOptions = {
  videoFile: File;
  audioFile: File | null;
  cropAreaPixels: Area;
  videoDimensions: { width: number; height: number };
  startSeconds: number;
  durationSeconds: number;
};

export type StickerEncodingCallbacks = {
  onProgress: (progress: number) => void;
  onStatus: (status: string) => void;
};

export type StickerEncodingResult = {
  files: StickerFiles;
  preview: Blob;
};
