import Cropper, { type Area, type Point } from "react-easy-crop";
import type { ChangeEventHandler, RefObject } from "react";

type CropCreatePanelProps = {
  busy: boolean;
  clipLength: number;
  clipStart: number;
  crop: Point;
  cropInteractionActive: boolean;
  cropReady: boolean;
  cropViewportSize: { width: number; height: number };
  durationSeconds: number;
  error: string;
  hasCropArea: boolean;
  maxClipLength: number;
  maxStart: number;
  progress: number;
  previewStageRef: RefObject<HTMLDivElement | null>;
  status: string;
  stepRef: RefObject<HTMLElement | null>;
  videoUrl: string;
  zoom: number;
  onClipLengthChange: ChangeEventHandler<HTMLInputElement>;
  onClipStartChange: ChangeEventHandler<HTMLInputElement>;
  onCreate: () => void;
  onCropAreaChange: (_area: Area, areaPixels: Area) => void;
  onCropChange: (crop: Point) => void;
  onCropComplete: (_area: Area, areaPixels: Area) => void;
  onInteractionEnd: () => void;
  onInteractionStart: () => void;
  onMediaLoaded: (
    naturalWidth: number,
    naturalHeight: number,
    duration: number,
  ) => void;
  getVideoDuration: () => number;
  onResetCrop: () => void;
  onVideoRefChange: (video: HTMLVideoElement | null) => void;
  onZoomChange: (zoom: number) => void;
};

const styles = {
  panel:
    "min-w-0 scroll-mt-6 rounded-[1.375rem] border border-border bg-surface p-6 shadow-[0_1rem_3rem_rgb(0_0_0_/_0.16)] max-[760px]:p-5 max-[430px]:p-4",
  heading: "flex items-center gap-3",
  headingSecondary: "mt-4 flex items-center gap-3",
  title:
    "text-[1.375rem] font-medium tracking-[-0.02em] max-[760px]:text-xl",
  subtitle: "text-[0.9375rem] font-medium tracking-[-0.0125rem]",
  description: "mt-1 text-[0.8125rem] text-muted",
  previewStage:
    "relative mx-auto mt-4 grid aspect-square min-w-0 w-[min(100%,18rem)] place-items-center overflow-hidden rounded-3xl border border-border bg-[#111411]",
  cropPreviewStage: "bg-[#111411] [background-image:none]",
  cropViewport: "relative max-w-full overflow-hidden",
  cropControls: "mt-3 flex justify-start",
  cropReset:
    "min-h-11 rounded-lg border border-[#394833] bg-[#1a2117] px-3 text-[0.8125rem] font-medium text-muted transition-[border-color] hover:border-green/60 disabled:cursor-not-allowed disabled:opacity-50",
  trimControls: "mt-4",
  rangeLabel:
    "mt-3 flex items-center justify-between text-[0.8125rem] text-[#c3cbc5]",
  rangeValue: "font-medium text-green",
  range: "mt-3 h-11 w-full cursor-pointer accent-green disabled:cursor-wait",
  rangeEnds: "mt-2 flex items-center justify-between text-[0.8125rem] text-muted",
  createButton:
    "mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-green px-4 text-base font-medium text-[#11170b] transition-transform duration-150 hover:-translate-y-px hover:bg-[#c8ff85] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50",
  spinner:
    "size-3.5 animate-spin rounded-full border-2 border-[#11170b]/25 border-t-[#11170b]",
  progressWrap: "mt-3",
  progressTrack: "h-1.5 overflow-hidden rounded-full bg-[#2a302b]",
  progressBar: "h-full rounded-full bg-green transition-[width] duration-200",
  progressText:
    "mt-2 flex items-center justify-between gap-2 text-[0.8125rem] text-muted",
  errorMessage:
    "mt-3 rounded-[0.6875rem] border border-[#53302d] bg-[#211514] px-3 py-3 text-sm leading-relaxed text-[#ffaaa1]",
} as const;

export default function CropCreatePanel({
  busy,
  clipLength,
  clipStart,
  crop,
  cropInteractionActive,
  cropReady,
  cropViewportSize,
  durationSeconds,
  error,
  hasCropArea,
  maxClipLength,
  maxStart,
  progress,
  previewStageRef,
  status,
  stepRef,
  videoUrl,
  zoom,
  getVideoDuration,
  onClipLengthChange,
  onClipStartChange,
  onCreate,
  onCropAreaChange,
  onCropChange,
  onCropComplete,
  onInteractionEnd,
  onInteractionStart,
  onMediaLoaded,
  onResetCrop,
  onVideoRefChange,
  onZoomChange,
}: CropCreatePanelProps) {
  const displayedStart = Math.min(clipStart, maxStart);
  const displayedLength = Math.min(clipLength, maxClipLength);

  return (
    <section
      ref={stepRef}
      id="workflow-create"
      data-workflow-step="create"
      className={styles.panel}
      aria-label="Crop and create sticker"
    >
      <div className={styles.heading}>
        <div>
          <h2 className={styles.title}>Crop and create</h2>
          <p className={styles.description}>
            Frame your clip and set its duration before creating
          </p>
        </div>
      </div>

      <div className={styles.headingSecondary}>
        <div>
          <h3 className={styles.subtitle}>Square crop</h3>
          <p className={styles.description}>
            Drag to reposition. Pinch or scroll to zoom.
          </p>
        </div>
      </div>
      <div
        ref={previewStageRef}
        className={`${styles.previewStage} ${styles.cropPreviewStage}`}
      >
        <div
          className={styles.cropViewport}
          style={{ width: cropViewportSize.width, height: cropViewportSize.height }}
        >
          <Cropper
            video={videoUrl}
            crop={crop}
            zoom={zoom}
            aspect={1}
            onCropChange={onCropChange}
            onZoomChange={onZoomChange}
            onCropComplete={onCropComplete}
            onCropAreaChange={onCropAreaChange}
            onInteractionStart={onInteractionStart}
            onInteractionEnd={onInteractionEnd}
            onMediaLoaded={(mediaSize) => {
              onMediaLoaded(
                mediaSize.naturalWidth,
                mediaSize.naturalHeight,
                getVideoDuration(),
              );
            }}
            setVideoRef={(ref) => onVideoRefChange(ref.current)}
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
          onClick={onResetCrop}
          disabled={busy || !cropReady || cropInteractionActive}
        >
          Reset crop
        </button>
      </div>

      <div className={styles.headingSecondary}>
        <div>
          <h3 className={styles.subtitle}>Clip duration</h3>
          <p className={styles.description}>
            Choose a short reaction up to 10 seconds
          </p>
        </div>
      </div>
      <div className={styles.trimControls}>
        <label className={styles.rangeLabel} htmlFor="clip-start">
          <span>Start time</span>
          <span className={styles.rangeValue}>{displayedStart.toFixed(2)}s</span>
        </label>
        <input
          id="clip-start"
          className={styles.range}
          type="range"
          min="0"
          max={maxStart.toFixed(2)}
          step="0.01"
          value={displayedStart.toFixed(2)}
          onChange={onClipStartChange}
          disabled={busy || !durationSeconds}
        />
        <label className={styles.rangeLabel} htmlFor="clip-length">
          <span>Duration</span>
          <span className={styles.rangeValue}>{displayedLength.toFixed(1)}s</span>
        </label>
        <input
          id="clip-length"
          className={styles.range}
          type="range"
          min="1"
          max={maxClipLength.toFixed(1)}
          step="0.5"
          value={displayedLength}
          onChange={onClipLengthChange}
          disabled={busy || !durationSeconds}
        />
        <div className={styles.rangeEnds}>
          <span>1 sec</span>
          <span>Max 10 sec</span>
        </div>
      </div>

      <button
        className={styles.createButton}
        type="button"
        onClick={onCreate}
        disabled={busy || !hasCropArea || cropInteractionActive}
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
      {error && (
        <p className={styles.errorMessage} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
