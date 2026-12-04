# Sticker Lab

A browser-based WhatsApp sound-sticker asset creator built with Next.js, React,
and FFmpeg WebAssembly.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On the first conversion,
the app downloads the FFmpeg WebAssembly core from jsDelivr. Selected video and
audio files are processed locally in the browser and are not uploaded.

## Create sticker assets

1. Select a video containing the visual clip.
2. Keep its original audio or optionally select a separate sound file.
3. Choose the start time and a duration of up to 10 seconds.
4. Create the sticker and download the animated WebP and Ogg Opus files
   separately or together as a ZIP.

Animated WebP output is adaptively compressed to stay below 480 KB, under
WhatsApp's documented 500 KB animated-sticker limit.

The browser preview uses MP3 for compatibility with browsers that cannot play
Opus OGG. The downloaded audio remains Opus OGG for the WhatsApp sticker.

To send directly to your own WhatsApp, load the `whatsapp-audio-sticker-sender`
extension as unpacked in Chrome, open and sign in to WhatsApp Web, then refresh
Sticker Lab. The site passes the paired WebP and OGG to the extension only after
you click **Send to my WhatsApp**; no sticker-delivery server is used. The
extension sends the sticker to your “Message Yourself” chat.

The ZIP is a container for the two paired assets, not an importable WhatsApp
sticker pack.
