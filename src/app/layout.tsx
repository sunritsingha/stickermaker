import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sticker Lab — WhatsApp sound stickers from video",
  description:
    "Turn a short video into an animated WhatsApp sticker with Opus audio, processed in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
