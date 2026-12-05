"use client";

import { useEffect, useRef } from "react";
import { EXTENSION_GUIDE_SEEN_KEY } from "../constants";

const styles = {
  helpButton:
    "group fixed bottom-5 right-5 z-50 grid size-12 place-items-center rounded-full border border-green/50 bg-green text-xl font-semibold text-[#11170b] shadow-[0_0.75rem_2rem_rgb(0_0_0_/_35%)] transition hover:-translate-y-0.5 hover:bg-[#c8ff85] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green",
  tooltip:
    "pointer-events-none absolute right-[calc(100%+0.75rem)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
  dialog:
    "extension-guide-scrollbar fixed inset-0 m-auto max-h-[min(90svh,48rem)] w-[calc(100%-2rem)] max-w-[36rem] overflow-y-auto rounded-2xl border border-border bg-[#111711] p-0 text-foreground shadow-[0_1.5rem_4rem_rgb(0_0_0_/_55%)] backdrop:bg-black/70 backdrop:backdrop-blur-sm",
  content: "p-5 sm:p-6",
  header: "flex items-start justify-between gap-4",
  eyebrow: "text-[0.75rem] font-medium uppercase tracking-[0.12em] text-green",
  title: "mt-2 text-[1.375rem] font-medium tracking-[-0.025em]",
  description: "mt-2 max-w-[31rem] text-sm leading-relaxed text-muted",
  close:
    "grid size-10 shrink-0 place-items-center rounded-lg border border-border text-lg text-muted transition hover:border-green/60 hover:text-green",
  download:
    "mt-4 flex min-h-12 w-full items-center justify-between rounded-lg bg-green px-4 text-sm font-medium text-[#17200f] transition hover:-translate-y-px hover:bg-[#c8ff85]",
  steps: "mt-5 grid gap-2.5",
  step: "flex gap-3 rounded-xl border border-border bg-[#171d18] p-3.5",
  stepNumber:
    "grid size-7 shrink-0 place-items-center rounded-lg bg-green/10 text-xs font-semibold text-green",
  stepText: "text-[0.8125rem] leading-relaxed text-muted",
  stepTitle: "mb-0.5 block text-sm font-medium text-foreground",
  note:
    "mt-4 rounded-lg border border-[#394833] bg-[#1a2117] p-3 text-[0.75rem] leading-relaxed text-muted",
} as const;

export default function ExtensionGuide() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (window.localStorage.getItem(EXTENSION_GUIDE_SEEN_KEY)) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    window.localStorage.setItem(EXTENSION_GUIDE_SEEN_KEY, "true");
  }, []);

  return (
    <>
      <button
        className={styles.helpButton}
        type="button"
        aria-label="How to use Sticker Lab"
        aria-haspopup="dialog"
        aria-controls="extension-guide-dialog"
        aria-describedby="extension-guide-tooltip"
        onClick={() => dialogRef.current?.showModal()}
      >
        <span aria-hidden="true">?</span>
        <span
          className={styles.tooltip}
          id="extension-guide-tooltip"
          role="tooltip"
        >
          How to use
        </span>
      </button>

      <dialog
        ref={dialogRef}
        id="extension-guide-dialog"
        className={styles.dialog}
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
        <div className={styles.content}>
          <div className={styles.header}>
            <div>
              <p className={styles.eyebrow}>One-time setup</p>
              <h2 className={styles.title} id="extension-guide-title">
                Install the WhatsApp sender
              </h2>
              <p className={styles.description}>
                Load the Chrome extension once. Then use Sticker Lab to send
                your finished sticker to yourself.
              </p>
            </div>
            <button
              className={styles.close}
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close extension setup guide"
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

          <a
            className={styles.download}
            href="https://files.catbox.moe/5b01pq.zip"
            target="_blank"
            rel="noopener noreferrer"
          >
            Download extension ZIP <span aria-hidden="true">↗</span>
          </a>

          <ol className={styles.steps}>
            <li className={styles.step}>
              <span className={styles.stepNumber}>1</span>
              <p className={styles.stepText}>
                <strong className={styles.stepTitle}>
                  Download and extract.
                </strong>
                Unzip the download into a folder you plan to keep.
              </p>
            </li>
            <li className={styles.step}>
              <span className={styles.stepNumber}>2</span>
              <p className={styles.stepText}>
                <strong className={styles.stepTitle}>
                  Open Chrome extensions.
                </strong>
                Enter{" "}
                <code className="rounded bg-surface-raised px-1.5 py-0.5 text-foreground">
                  chrome://extensions
                </code>{" "}
                in Chrome and turn on Developer mode.
              </p>
            </li>
            <li className={styles.step}>
              <span className={styles.stepNumber}>3</span>
              <p className={styles.stepText}>
                <strong className={styles.stepTitle}>
                  Load the unpacked extension.
                </strong>
                Click{" "}
                <strong className="font-medium text-foreground">
                  Load unpacked
                </strong>{" "}
                and choose the extracted folder containing{" "}
                <code className="rounded bg-surface-raised px-1.5 py-0.5 text-foreground">
                  manifest.json
                </code>
                .
              </p>
            </li>
            <li className={styles.step}>
              <span className={styles.stepNumber}>4</span>
              <p className={styles.stepText}>
                <strong className={styles.stepTitle}>
                  Connect WhatsApp Web.
                </strong>
                Sign in at WhatsApp Web, then refresh Sticker Lab.
              </p>
            </li>
            <li className={styles.step}>
              <span className={styles.stepNumber}>5</span>
              <p className={styles.stepText}>
                <strong className={styles.stepTitle}>
                  Send your sticker.
                </strong>
                Create a sticker and select{" "}
                <strong className="font-medium text-foreground">
                  Send to my WhatsApp
                </strong>
                . The extension sends it to your Message Yourself chat.
              </p>
            </li>
          </ol>

          <p className={styles.note}>
            Keep the extracted extension folder in the same location. Moving or
            deleting it can disable the unpacked extension.
          </p>
        </div>
      </dialog>
    </>
  );
}
