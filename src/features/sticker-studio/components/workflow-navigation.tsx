import type { WorkflowStep } from "../types";

type WorkflowNavigationProps = {
  activeStep: WorkflowStep;
  hasVideo: boolean;
  onNavigate: (step: WorkflowStep) => void;
};

const styles = {
  nav: "fixed right-5 top-1/2 z-50 flex -translate-y-1/2 flex-col gap-1 rounded-full border border-border bg-surface/90 p-1.5 shadow-[0_0.75rem_2rem_rgb(0_0_0_/_0.28)] backdrop-blur-lg max-[1023px]:right-2",
  dot: "grid size-11 place-items-center rounded-full transition-colors hover:bg-surface-raised focus-visible:outline-offset-2",
  marker: "size-2.5 rounded-full bg-muted transition-all",
  active: "bg-green shadow-[0_0_0_4px_rgb(193_241_123_/_14%)]",
} as const;

export default function WorkflowNavigation({
  activeStep,
  hasVideo,
  onNavigate,
}: WorkflowNavigationProps) {
  return (
    <nav className={styles.nav} aria-label="Sticker workflow">
      <button
        className={styles.dot}
        type="button"
        title="Upload video"
        aria-label="Go to upload video"
        aria-current={activeStep === "upload" ? "step" : undefined}
        onClick={() => onNavigate("upload")}
      >
        <span
          className={`${styles.marker} ${activeStep === "upload" ? styles.active : ""}`}
        />
      </button>
      {hasVideo && (
        <>
          <button
            className={styles.dot}
            type="button"
            title="Crop and create"
            aria-label="Go to crop and create"
            aria-current={activeStep === "create" ? "step" : undefined}
            onClick={() => onNavigate("create")}
          >
            <span
              className={`${styles.marker} ${activeStep === "create" ? styles.active : ""}`}
            />
          </button>
          <button
            className={styles.dot}
            type="button"
            title="Send sticker"
            aria-label="Go to send sticker"
            aria-current={activeStep === "send" ? "step" : undefined}
            onClick={() => onNavigate("send")}
          >
            <span
              className={`${styles.marker} ${activeStep === "send" ? styles.active : ""}`}
            />
          </button>
        </>
      )}
    </nav>
  );
}
