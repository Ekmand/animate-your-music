# Animate Your Music

Browser-based Animusic-inspired performances. Upload a song; a stylized 3D band plays along — analyzed and rendered entirely in your browser.

## Features

- **3D Band** (default) — mechanical instruments driven by the track
- **Procedural Stage** — song-seeded layouts and palettes
- **Visualizer** — lighter reactive mode for weaker devices
- **Hybrid analysis** — fast spectrum/beat path, then local HPSS stem isolation in a Web Worker
- **Camera controls** — `J`/`K` focus, `G` cycles Wide → Close-up → Smart
- **Client-only** — audio stays on the device; deploys cleanly to Vercel

## Develop

```bash
npm install
npm run dev
```

### Optional local demo track

Copyrighted demo audio is gitignored. To enable the landing-page demo button locally:

1. Place an MP3 at `public/demos/pompeii-mmxxiii.mp3`
2. Restart the dev server

## Build

```bash
npm run build
npm run preview
```

## Deploy (Vercel)

1. Import this repo in [Vercel](https://vercel.com)
2. Framework preset: Vite (`vercel.json` is included)

No server-side audio processing is required.
