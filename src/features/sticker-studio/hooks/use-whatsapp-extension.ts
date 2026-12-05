import { useEffect, useRef, useState } from "react";
import { blobToBase64, getErrorMessage, isExtensionMessage } from "../utils";
import type { StickerFiles } from "../types";
import type { ExtensionStatus } from "../types";

type UseWhatsAppExtensionOptions = {
  files: StickerFiles | null;
  durationSeconds: number;
};

export function useWhatsAppExtension({
  files,
  durationSeconds,
}: UseWhatsAppExtensionOptions) {
  const sendRequestRef = useRef<string | null>(null);
  const sendTimeoutRef = useRef<number | null>(null);
  const [extensionStatus, setExtensionStatus] = useState<ExtensionStatus>("checking");
  const [sendStatus, setSendStatus] = useState("");
  const [sending, setSending] = useState(false);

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
        sendTimeoutRef.current = null;
      }
    };
  }, []);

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
            durationSec: durationSeconds,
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

  function clearSendStatus() {
    setSendStatus("");
  }

  return {
    extensionStatus,
    sendStatus,
    sending,
    sendToWhatsApp,
    clearSendStatus,
  };
}
