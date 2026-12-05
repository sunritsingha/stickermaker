import type { ChangeEventHandler, RefObject } from "react";
import { formatBytes } from "../utils";

type UploadPanelProps = {
  audioFieldRef: RefObject<HTMLDivElement | null>;
  audioFile: File | null;
  audioInputRef: RefObject<HTMLInputElement | null>;
  stepRef: RefObject<HTMLElement | null>;
  videoFile: File | null;
  videoInputRef: RefObject<HTMLInputElement | null>;
  videoSeconds: number;
  onAudioChange: ChangeEventHandler<HTMLInputElement>;
  onContinue: () => void;
  onRemoveAudio: () => void;
  onRemoveVideo: () => void;
  onVideoChange: ChangeEventHandler<HTMLInputElement>;
};

const styles = {
  panel:
    "min-w-0 scroll-mt-6 rounded-[1.375rem] border border-border bg-surface p-6 shadow-[0_1rem_3rem_rgb(0_0_0_/_0.16)] max-[760px]:p-5 max-[430px]:p-4",
  title:
    "text-[1.375rem] font-medium tracking-[-0.02em] max-[760px]:text-xl",
  subtitle: "text-[0.9375rem] font-medium tracking-[-0.0125rem]",
  description: "mt-1 text-[0.8125rem] text-muted",
  grid: "mt-5 grid min-w-0 gap-6 md:grid-cols-2",
  field: "flex min-w-0 flex-col",
  content: "mt-4 flex flex-col gap-2",
  hiddenInput: "hidden",
  dropzone:
    "flex min-h-[4.375rem] w-full flex-row items-center justify-start gap-3 rounded-xl border border-dashed border-[#465443] bg-[#151a16] px-3 text-left text-inherit transition duration-150 ease-out hover:border-green hover:bg-[#192019] active:scale-[0.995]",
  uploadIcon:
    "grid size-10 shrink-0 place-items-center rounded-lg border border-green/20 bg-green/10 text-xl text-green",
  pickerCopy: "flex min-w-0 flex-1 flex-col gap-1",
  dropTitle: "text-sm font-medium",
  dropSub: "text-[0.8125rem] text-muted",
  fileCard:
    "flex min-h-[4.375rem] items-center gap-3 rounded-xl border border-border bg-[#171d18] p-3",
  fileIcon:
    "grid size-10 shrink-0 place-items-center rounded-lg bg-[#26301f] text-sm text-green",
  audioFileIcon: "bg-[#26301f] text-lg text-green",
  fileDetails: "flex min-w-0 flex-1 flex-col items-start gap-1",
  fileName: "max-w-full truncate text-sm font-medium",
  fileMeta: "max-w-full truncate text-[0.8125rem] text-muted",
  removeButton:
    "grid size-11 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-[1.375rem] text-muted transition-colors hover:bg-[#281918] hover:text-danger",
  audioPicker:
    "flex min-h-[4.375rem] w-full items-center gap-3 rounded-xl border border-border bg-[#171d18] p-2.5 text-left transition-colors hover:border-[#53654c] hover:bg-[#1b231c] disabled:cursor-not-allowed disabled:opacity-55",
  audioPickerIcon:
    "grid size-9 shrink-0 place-items-center rounded-lg bg-[#26301f] text-lg text-green",
  audioPickerTitle: "text-sm font-medium",
  audioPickerMeta: "text-[0.8125rem] text-muted",
  mediaContinue:
    "min-h-11 rounded-lg border border-[#394833] bg-[#1a2117] px-3 text-[0.8125rem] font-medium text-muted transition hover:border-green/60 hover:text-green",
} as const;

export default function UploadPanel({
  audioFieldRef,
  audioFile,
  audioInputRef,
  stepRef,
  videoFile,
  videoInputRef,
  videoSeconds,
  onAudioChange,
  onContinue,
  onRemoveAudio,
  onRemoveVideo,
  onVideoChange,
}: UploadPanelProps) {
  return (
    <section
      ref={stepRef}
      id="workflow-upload"
      data-workflow-step="upload"
      className={`${styles.panel} lg:col-span-2`}
      aria-label="Upload video and sound"
    >
      <div>
        <h2 className={styles.title}>Video and sound</h2>
        <p className={styles.description}>
          Choose a video and its optional audio track
        </p>
      </div>

      <div className={styles.grid}>
        <div className={styles.field}>
          <h3 className={styles.subtitle}>Video clip</h3>
          <p className={styles.description}>MP4, MOV, or WebM, up to 100 MB</p>
          <input
            ref={videoInputRef}
            className={styles.hiddenInput}
            type="file"
            accept="video/*"
            onChange={onVideoChange}
          />
          <div className={styles.content}>
            {!videoFile ? (
              <button
                className={styles.dropzone}
                onClick={() => videoInputRef.current?.click()}
                type="button"
              >
                <span className={styles.uploadIcon} aria-hidden="true">
                  ↑
                </span>
                <span className={styles.pickerCopy}>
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
                  onClick={onRemoveVideo}
                  type="button"
                  aria-label="Remove video"
                >
                  <svg
                    aria-hidden="true"
                    className="size-4"
                    viewBox="0 0 16 16"
                    fill="none"
                  >
                    <path
                      d="m4 4 8 8m0-8-8 8"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth="1.5"
                    />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        <div ref={audioFieldRef} className={styles.field}>
          <h3 className={styles.subtitle}>Audio track</h3>
          <p className={styles.description}>
            Use clip audio or add a separate track
          </p>
          <input
            ref={audioInputRef}
            className={styles.hiddenInput}
            type="file"
            accept="audio/*,.opus"
            onChange={onAudioChange}
          />
          <div className={styles.content}>
            {audioFile ? (
              <div className={styles.fileCard}>
                <div className={`${styles.fileIcon} ${styles.audioFileIcon}`}>
                  ♫
                </div>
                <div className={styles.fileDetails}>
                  <strong className={styles.fileName}>{audioFile.name}</strong>
                  <span className={styles.fileMeta}>
                    {formatBytes(audioFile.size)} · Separate audio track
                  </span>
                </div>
                <button
                  className={styles.removeButton}
                  onClick={onRemoveAudio}
                  type="button"
                  aria-label="Remove audio"
                >
                  <svg
                    aria-hidden="true"
                    className="size-4"
                    viewBox="0 0 16 16"
                    fill="none"
                  >
                    <path
                      d="m4 4 8 8m0-8-8 8"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth="1.5"
                    />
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
                  <span className={styles.pickerCopy}>
                    <strong className={styles.audioPickerTitle}>
                      Add an audio file
                    </strong>
                    <small className={styles.audioPickerMeta}>
                      MP3, WAV, M4A, OGG, Opus
                    </small>
                  </span>
                </button>
                {videoFile && (
                  <button
                    className={styles.mediaContinue}
                    type="button"
                    onClick={onContinue}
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
  );
}
