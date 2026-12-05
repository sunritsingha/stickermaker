import Image from "next/image";
import type { RefObject } from "react";
import type { ExtensionStatus, StickerFiles } from "../types";
import { formatBytes, saveBlob } from "../utils";

type SendPanelProps = {
  audioUrl: string | null;
  durationSeconds: number;
  extensionStatus: ExtensionStatus;
  files: StickerFiles | null;
  outputUrl: string | null;
  sending: boolean;
  sendStatus: string;
  stepRef: RefObject<HTMLElement | null>;
  onEditOutput: () => void;
  onSend: () => void;
};

const styles = {
  panel:
    "min-w-0 scroll-mt-6 rounded-[1.375rem] border border-border bg-surface p-6 shadow-[0_1rem_3rem_rgb(0_0_0_/_0.16)] max-[760px]:p-5 max-[430px]:p-4",
  heading: "flex items-center gap-3",
  title:
    "text-[1.375rem] font-medium tracking-[-0.02em] max-[760px]:text-xl",
  description: "mt-1 text-[0.8125rem] text-muted",
  previewTop: "flex items-center justify-between text-[0.8125rem] font-medium text-muted",
  previewDuration:
    "rounded-md bg-[#26301f] px-2.5 py-1 text-[0.8125rem] font-medium text-green",
  previewStage:
    "relative mx-auto mt-4 grid aspect-square min-w-0 w-[min(100%,18rem)] place-items-center overflow-hidden rounded-3xl border border-border bg-[#111411] [background-image:linear-gradient(45deg,#151916_25%,transparent_25%),linear-gradient(-45deg,#151916_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#151916_75%),linear-gradient(-45deg,transparent_75%,#151916_75%)] [background-position:0_0,0_0.5rem,0.5rem_-0.5rem,-0.5rem_0] [background-size:1rem_1rem]",
  stickerPreview: "size-full object-cover",
  previewPlaceholder: "flex flex-col items-center gap-3",
  placeholderSticker:
    "grid size-[8.25rem] place-items-center rounded-[2.5rem] border-4 border-[#f1f3eb] bg-linear-to-br from-[#c0f581] to-[#6ea73d] text-[3.875rem] shadow-[0_1.125rem_2.75rem_rgb(132_197_76_/_0.22)]",
  previewPlaceholderText:
    "max-w-[18rem] text-center text-[0.8125rem] leading-relaxed text-muted",
  previewTip: "mt-6 rounded-xl border border-border bg-[#151a16]",
  tipCard: "flex gap-3 p-4",
  tipIcon: "text-lg text-green",
  tipText: "text-sm font-medium",
  tipDescription: "mt-1 text-[0.8125rem] leading-relaxed text-muted",
  outputPanel: "mt-4 rounded-xl border border-border bg-[#151a16] p-3",
  outputHeader: "flex items-center gap-3",
  successCheck:
    "grid size-[1.8125rem] shrink-0 place-items-center rounded-full bg-green text-xs font-black text-[#13200b]",
  outputHeaderCopy: "flex flex-col gap-1",
  outputTitle: "text-sm font-medium",
  outputSubtitle: "text-[0.8125rem] text-muted",
  audioPreview: "mt-3 block h-[2.375rem] w-full accent-green",
  audioNote: "mt-2 block text-[0.8125rem] leading-relaxed text-muted",
  extensionDelivery: "mt-3",
  extensionStatus: "text-[0.8125rem] leading-relaxed text-[#b4c0b1]",
  extensionButton:
    "mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#53654c] bg-transparent px-4 text-sm font-medium text-green transition hover:border-green hover:bg-green/10 disabled:cursor-not-allowed disabled:opacity-55",
  sendSpinner:
    "size-3 animate-spin rounded-full border-2 border-green/25 border-t-green",
  sendSuccess: "mt-2 text-[0.8125rem] leading-relaxed text-[#8ee6a1]",
  errorMessage:
    "mt-3 rounded-[0.6875rem] border border-[#53302d] bg-[#211514] px-3 py-3 text-sm leading-relaxed text-[#ffaaa1]",
  outputActions: "mt-3 grid gap-2 min-[480px]:grid-cols-[minmax(0,1fr)_auto]",
  downloadButton:
    "flex min-h-11 w-full items-center justify-between rounded-lg bg-green px-3 text-[0.8125rem] font-medium text-[#17200f] transition hover:-translate-y-px hover:bg-[#c8ff85] disabled:cursor-not-allowed disabled:opacity-55",
  editOutputButton:
    "min-h-11 rounded-lg border border-[#394833] px-3 text-[0.8125rem] font-medium text-muted transition hover:border-green/60 hover:text-green",
  individualDownloads: "group mt-3 border-t border-border pt-3",
  individualDownloadsSummary:
    "flex list-none cursor-pointer items-center justify-between gap-3 text-[0.8125rem] font-medium text-muted transition-colors hover:text-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/50 [&::-webkit-details-marker]:hidden",
  outputFiles: "mt-2 grid grid-cols-2 gap-2",
  outputFile:
    "flex min-w-0 flex-col items-start gap-1 rounded-lg border border-[#30392e] bg-[#1a2117] p-2.5 text-left transition hover:-translate-y-px hover:border-green hover:bg-[#20291b]",
  outputFileTop: "flex w-full items-center justify-between",
  outputFileArrow:
    "size-4 shrink-0 text-muted transition-transform group-hover:translate-y-0.5 group-hover:text-green",
  outputFileType: "text-[0.8125rem] font-medium text-green",
  outputFileName: "text-[0.8125rem] font-medium",
  outputFileSize: "text-[0.8125rem] text-muted",
  outputNote: "mt-2 text-[0.75rem] leading-relaxed text-muted",
} as const;

export default function SendPanel({
  audioUrl,
  durationSeconds,
  extensionStatus,
  files,
  outputUrl,
  sending,
  sendStatus,
  stepRef,
  onEditOutput,
  onSend,
}: SendPanelProps) {
  return (
    <section
      ref={stepRef}
      id="workflow-send"
      data-workflow-step="send"
      className={styles.panel}
      aria-label="Send sticker"
    >
      <div className={styles.heading}>
        <div>
          <h2 className={styles.title}>Send your sticker</h2>
          <p className={styles.description}>
            Preview, send to WhatsApp, or download the files
          </p>
        </div>
      </div>
      <div className={styles.previewTop}>
        <span>{outputUrl ? "Sticker preview" : "Your finished sticker"}</span>
        <span className={styles.previewDuration}>{durationSeconds.toFixed(1)}s</span>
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
              <small className={styles.outputSubtitle}>
                Visual sticker and sound track
              </small>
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
              <small className={styles.audioNote}>
                Preview of the sticker audio track
              </small>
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
              onClick={onSend}
              disabled={sending || extensionStatus !== "connected"}
              aria-busy={sending}
            >
              {sending && (
                <span className={styles.sendSpinner} aria-hidden="true" />
              )}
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
              onClick={onEditOutput}
            >
              Edit crop &amp; timing
            </button>
          </div>
          <details className={styles.individualDownloads}>
            <summary className={styles.individualDownloadsSummary}>
              <span>Separate files</span>
              <span className="flex shrink-0 items-center gap-2">
                WEBP + OGG
                <svg
                  aria-hidden="true"
                  className="size-4 transition-transform group-open:rotate-180"
                  viewBox="0 0 16 16"
                  fill="none"
                >
                  <path
                    d="m4 6 4 4 4-4"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                  />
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
                  <svg
                    className={styles.outputFileArrow}
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                  >
                    <path
                      d="M8 2.5v8m0 0 3-3m-3 3-3-3M3 12.5v1h10v-1"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                    />
                  </svg>
                </span>
                <strong className={styles.outputFileName}>Sticker</strong>
                <small className={styles.outputFileSize}>
                  {formatBytes(files.webp.size)}
                </small>
              </button>
              <button
                className={`${styles.outputFile} group`}
                type="button"
                aria-label={`Download ${files.stickerName} Ogg Opus audio`}
                onClick={() => saveBlob(files.ogg, `${files.stickerName}.ogg`)}
              >
                <span className={styles.outputFileTop}>
                  <span className={styles.outputFileType}>OGG</span>
                  <svg
                    className={styles.outputFileArrow}
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                  >
                    <path
                      d="M8 2.5v8m0 0 3-3m-3 3-3-3M3 12.5v1h10v-1"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                    />
                  </svg>
                </span>
                <strong className={styles.outputFileName}>Audio</strong>
                <small className={styles.outputFileSize}>
                  {formatBytes(files.ogg.size)}
                </small>
              </button>
            </div>
          </details>
          <p className={styles.outputNote}>
            The WebP sticker and Opus audio together stay under 500 KB.
          </p>
        </div>
      ) : (
        <div className={`${styles.previewTip} ${styles.tipCard}`}>
          <span className={styles.tipIcon}>✦</span>
          <div>
            <strong className={styles.tipText}>Ready when you are</strong>
            <p className={styles.tipDescription}>
              Create your sticker in the previous step. This section will take
              you to sending and downloads.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
