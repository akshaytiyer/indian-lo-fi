# Indian Lo Fi

A saloon.wtf-style listening room: full-bleed atmosphere, brand-forward hero, and a glass player that streams a curated YouTube playlist through a **hidden YouTube IFrame API** player (audio-first UI — no visible video).

## How saloon.wtf works (reverse-engineered)

| Piece | Approach |
| --- | --- |
| Stack | Next.js (OpenNext on Cloudflare) |
| Audio | Official YouTube IFrame API; player is 1×1px / hidden |
| Playlist | Baked JSON of `{ youtubeId, title, artist, cover }` in the client bundle |
| Covers | Local `/covers/{id}.jpg` (we use `i.ytimg.com` thumbnails instead) |
| Start offset | Videos start at ~5s to skip cold opens |
| Online count | Live presence badge (we ship a lightweight ambient estimate; swap for real presence later) |
| UI | Full-bleed photo/gradient, centered logo, frosted player pill, spinning vinyl art |

This project recreates that **experience** under the **Indian Lo Fi** brand — not a pixel clone of their assets.

## Quick start

```bash
npm install
npm run dev
```

Open the local URL Vite prints, then hit play (browsers block autoplay with sound until a user gesture).

## Customize the playlist

Edit [`src/data/playlist.json`](src/data/playlist.json):

```json
{
  "id": "YOUTUBE_VIDEO_ID",
  "youtubeId": "YOUTUBE_VIDEO_ID",
  "title": "Song title",
  "artist": "Artist",
  "cover": "https://i.ytimg.com/vi/YOUTUBE_VIDEO_ID/hqdefault.jpg"
}
```

Optional helper (needs a [YouTube Data API](https://developers.google.com/youtube/v3) key):

```bash
YOUTUBE_API_KEY=xxx node scripts/fetch-playlist.mjs PLAYLIST_ID
```

Update Spotify / YT Music links in [`src/App.tsx`](src/App.tsx).

## Deploy

Static build — works on Vercel, Netlify, Cloudflare Pages, GitHub Pages.

```bash
npm run build
npm run preview   # local check of dist/
```

**Vercel**

```bash
npx vercel
```

**Netlify** — publish directory `dist`, build command `npm run build`.

**Cloudflare Pages** — same build; output `dist`.

## Notes

- Playback depends on YouTube embed availability (region, login walls, video permissions).
- Do not download or re-host copyrighted audio; this only embeds YouTube.
- For a real “X online” counter, wire PartyKit / Cloudflare Durable Objects to replace `OnlineBadge`.
