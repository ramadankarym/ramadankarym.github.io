# vendor/

`mp4-muxer.min.mjs` — [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) v5.2.2, MIT licence.
Fetched from `https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.min.mjs`.

Used by `tool.js` to mux H.264 video and AAC audio produced by WebCodecs into a
plain MP4 (`fastStart: 'in-memory'`, so the moov box comes before the mdat box).
WhatsApp's documented requirement is H.264 + AAC in MP4 with the moov first:
https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/video-messages

Loaded only when a visitor creates a video and the browser supports AAC encoding.
