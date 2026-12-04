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

Animated WebP output is adaptively compressed not to exceed 500 KB. This limit
applies only to the animated sticker; it does not cap the Ogg Opus audio.

The browser preview uses MP3 for compatibility with browsers that cannot play
Opus OGG. The downloaded audio remains Opus OGG for the WhatsApp sticker.

## Install the Chrome sender extension

[Download the WhatsApp sender extension ZIP](https://files.catbox.moe/5b01pq.zip),
then extract it to a folder you plan to keep. In Chrome, open
`chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and
select the extracted folder containing `manifest.json`.

Open and sign in to WhatsApp Web, then refresh Sticker Lab. After creating a
sticker, click **Send to my WhatsApp** to send it to your “Message Yourself”
chat. The site passes the paired WebP and OGG to the extension only after you
click the button; no sticker-delivery server is used.

The sticker asset ZIP is a container for the two paired files, not an
importable WhatsApp sticker pack.
