# Changelog

Notable changes are recorded here. Version numbers follow Semantic Versioning.

## Unreleased

## 0.5.2 - 2026-12-18

- Security:
  - Pin Node.js runtime to `26.15.1` (`node:26.15.1-bookworm-slim` in `Dockerfile`, `node-version: 26.15.1` in `.github/workflows/ci.yml`, and `"node": ">=26.15.1 <27"` in `package.json`) to address the critical Node.js 26.x (< `26.15.1`, CVSS 9.8) vulnerability.

## 0.5.1 - 2026-12-17

- Gallery UX & Anti-Spam WhatsApp Opt-In (`/galeri`, `/foto`):
  - Add gold spinner, real phased download/scan progress bar (`18%` -> `100%`), and GPU-accelerated laser/shimmer scanner overlay on selfie preview (`faceRecognition.ts`, `GalleryGatewaySection.tsx`, `index.css`, respecting `prefers-reduced-motion`).
  - Replace unsolicited outbound WhatsApp messages on payment settlement with automatic 6-hour `HttpOnly` cookie persistence (`aversa44_gallery_access`), one-click **Salin Link 6 Jam**, and opt-in **Simpan ke WhatsApp** / recovery (`GALERI AVERSA [GAL44-...]`) so users message the bot first.

## 0.5.0 - 2026-12-17

- Gateway Galeri Foto Donasi 6 Jam (`/galeri`, `/foto`) & Panel S3 (`/office/galeri`):
  - Add scan-first 3-step public gallery gateway (`1. Cek Wajah Anda` -> `2. Konfirmasi Hasil` -> `3. Donasi QRIS & Buka 6 Jam`) branded as **AVERSA 44 x SinemaTIK** with rate-limited `POST /api/gallery/public-face-search`, blurred locked match previews, official anti-disappointment confirmation prompts when 0 faces match, and a general-documentation bypass sheet.
  - Add Google Drive-style explorer UI (`GalleryGatewaySection`) with live 6-hour countdown timer, folder breadcrumbs, Grid/List toggle, filename search, multi-select download, HD lightbox, client-side `@vladmandic/face-api` search (`public/models/face-api/`), and one-click **"Tampilkan Semua Foto"** fallback.
  - Integrate QBiz Dynamic QRIS & fallback Static-to-Dynamic QRIS (`GAL44-*`), WhatsApp 6-hour temporary link delivery via GOWA (`AVERSA YA`/`TOLAK GAL44-*`), private S3 upload (`x-amz-acl: private`), S3 `ListObjectsV2` prefix sync (`aversa-media/galeri`), and 10-minute AWS SigV4 Presigned GET URLs (`s3-storage.ts`).
  - Add `/office/galeri` (`GalleryAdminModule`) for `ADMIN` and `MEDIA` roles with S3 prefix config & sync, album management, batch photo upload, browser-based AI face indexing, and donation tracking.
- Media Studio Zero-Edit, Remotion 3D & Export History (`/office/media-studio`):
  - Integrate 3-step wizard (`2. Desain & Mode`) with `Poster & Bingkai Kanvas` vs `Video Motion 3D (Remotion)` (`Royal Orbit` & `Dynamic Beat-Punch` with background-only 3D parallax, stable foreground, and ReactBits-style SVG sparkles), `H-X` countdown plaque, aligned sponsor hierarchy, Zero-Edit presets, and R2/local `studio_exports` history with delete cleanup.

## 0.4.0 - 2026-12-10

- Periksa Mata Gratis bersama Natamata Optic (`/periksa-mata`):
  - Add dedicated `/periksa-mata` registration page featuring dual-brand AVERSA 44 x Natamata Optic header with transparent Natamata Optic logo extracted from the official poster PDF, unique WhatsApp phone enforcement (`HTTP 409` on duplicate), 3-question eye-health survey, and simple thank-you confirmation state.
  - Add per-route OpenGraph & Twitter meta tags for `/periksa-mata` with a dedicated `1200x630` social share banner (`/og-banner-periksa-mata.png`).
  - Add `/office/periksa-mata` admin module with registrant statistics, search, delete confirmation, WhatsApp export PIN management (`natamata_config`), formatted 2-sheet `.xlsx` report export (`write-excel-file`), and `EXPORT NATAMATA <PIN>` WhatsApp bot command.
- Promo Coupons & Checkout UX:
  - Add `coupons` CRUD (`/office/kupon`), `POST /api/coupons/validate`, atomic coupon discount & usage tracking in `POST /api/orders`, and usage rollback on `DELETE /api/admin/orders/:orderCode`.
  - Add Step-1 Checkout coupon input, Floating Bottom Cart Pill (`App.tsx`), and `Cache-Control: no-store, no-cache, must-revalidate, max-age=0` on SPA `index.html`.
- Hybrid QRIS Fallback, S3 Proof Upload & Merch Hygiene:
  - Support Static-to-Dynamic EMVCo QRIS fallback (`STATIC_DYNAMIC_FALLBACK`) in production even when QBiz gateway is disabled, S3/R2 payment proof upload, WhatsApp Admin payment approval/rejection (`AVERSA YA`/`TOLAK`), SinemaTIK merch branding, and admin order history deletion.

## 0.3.0 - 2026-11-25

- Security & Network Resilience:
  - Allow verified private LAN (`10.*`, `172.16-31.*`, `192.168.*`, `127.0.0.1`) and Tailscale (`100.64-127.*`) peers/origins, bypass Turnstile automatically for verified private/Tailscale client IPs while keeping Turnstile mandatory for public internet traffic, and scope cookie `secure` flag to HTTPS requests (`isHttpsRequest`).
  - Add per-IP/username failed-login brute-force throttling (`HTTP 429`), `bodyLimit` (9 MB) on `/api/admin/media/upload`, defense-in-depth secret checks in `crypto-ticket.ts` and `wallet-auth.ts`, and cap SSE subscribers on `/api/obs/stream`.
- Performance & Lightweight Delivery:
  - Enable `hono/compress` (excluding `/api/obs/stream` SSE), add `Cache-Control: public, max-age=31536000, immutable` on hashed `/assets/*` and `max-age=86400` on static assets, and remove the 1-second polling loop on `/api/obs/stream`.
- Branded Error Pages:
  - Add Royal Plum & Gold HTML error pages for `400`, `403`, `404`, `500`, `502`, `503`, `505` (`/error/:code`, `/errors/:code.html`, `app.onError`, strict SPA route whitelist returning `404` on unknown routes, and `deploy/nginx-aversa.conf.example` integration).
- CI/CD:
  - Trigger `.github/workflows/release.yml` on `push` to `main` for `:latest` GHCR builds without requiring a new git tag on every hotfix, and consolidate today's Media UI, OBS Broadcast, and Security/Perf updates into `v0.3.0`.

## 0.2.15 - 2026-11-25

- Turnstile LAN & Tailscale Verification: Match Cloudflare Turnstile expected hostname against the validated request `Origin`/`Host` (`10.*`, `172.16-31.*`, `192.168.*`, `100.64-127.*`, `localhost`, or `PUBLIC_SITE_URL`) and omit private `remoteip` from `siteverify` so `/office` login and checkout work cleanly over local/Tailscale IPs.

## 0.2.14 - 2026-11-25

- Server CORS & Network Access: Allow direct access and browser writes from private LAN (`10.*`, `172.16-31.*`, `192.168.*`) and Tailscale (`100.64-127.*`) IPs/origins, and scope `secure` cookie flag to HTTPS requests so local/Tailscale HTTP sessions work seamlessly when internet/CDN is degraded.
- OBS Live Broadcast Motion: Remove conflicting CSS `.obs-scene-leaving .obs-frame` animation and prime `[data-motion-detail]` elements at `0ms` so `BroadcastPanelMotion` transitions enter and exit without any 1-frame flash.

## 0.2.13 - 2026-11-25

- OBS Live Broadcast (`/obs`): Redesign overlay composition to remove forced stacked sponsor boxes below camera presets (`lower_third`, `guest_spotlight`, `rundown_schedule`, `corner_bug`), align `Official Media Partner` horizontally at top-right opposite the school identity at top-left, use a single-row left-to-right sponsor ribbon at the bottom on `full_frame`, integrate 1 rotating sponsor inside `lower_third`, and preserve `standby_soon` and `sponsor_wall`.
- OBS Live Broadcast Motion: Keep top header static across camera preset switches and add `BroadcastPanelMotion` (Anime.js v4 + ReactBits) supporting all 5 transition presets (`broadcast_wipe`, `slide_edge`, `zoom_pop`, `fade_smooth`, `cut`) plus live-text-update golden sheen without closing the Lower-Third box.

## 0.2.12 - 2026-11-25

- Media Studio (`/office/media-studio`): Set default aspect ratio to `9:16` (Portrait for Reels / TikTok / Story).

## 0.2.11 - 2026-11-25

- Media Studio (`/office/media-studio`): Reorganize editor controls into a 3-step segmented workflow (`1. Media`, `2. Desain`, `3. Teks & Opsi`) with Prev/Next navigation, and move primary preview/export actions (`Putar Pratinjau`, `Unduh Poster PNG`, `Ekspor MP4`) directly onto the sticky Preview card.
- Logo & Sponsor (`/office/logo-media`): Add an Official Media Partner preview card, group sponsors into **Sponsor Utama (3 Teratas)** and **Sponsor Pendukung**, and add one-click up/down reorder buttons.
- Live Streaming Kit (`/office/live-kit`): Split into `Kontrol Layar OBS` and `Mesin Siaran Cloud` tabs with live status badges (`ON AIR`/`SIAP`, `OBS Terhubung`), one-click copy buttons for RTMP/OBS Key/SRT, and updated layout preset descriptions.
- Office Sidebar (`OfficePortal`): Simplify `TIM MEDIA & SIARAN` menu labels and descriptions.

## 0.2.10 - 2026-11-25

- Media Studio: Position the sponsor and Official Media Partner block directly below the title/subtitle on Intro, Highlight, and Outro scenes (and empty posters), while anchoring it with a ~7.2% bottom margin on 9:16 photo/video scenes.
- Media Studio: Add smart empty-text auto-collapse so clearing any text field drops upper lines down cleanly without leaving dead vertical space.
- Media Studio & OBS Live Stream: Enlarge primary (~1.45x), supporting (~2.5x), and Official Media Partner (~1.5x) logos for mobile and 1080p legibility.
- Media Studio & OBS Live Stream: Standardize one unified `SMAN 1 Gedeg | 44 | AVERSA` identity lockup (top-center in Media Studio & OBS Standby, top-left in OBS camera presets) and unify OBS sponsors + Official Media Partner into a symmetrical bottom broadcast panel.

## 0.2.9 - 2026-11-24

- Media Studio & OBS Broadcast Overlay: Implement a balanced Smart Grid for sponsors when there are many active sponsors, prominently prioritizing the top 3 as primary sponsors on Row 1 and distributing remaining supporting sponsors evenly below.

## 0.2.8 - 2026-11-24

- Media Studio: Anchor the sponsor and Official Media Partner credits strip near the bottom edge (~3% margin) across all aspect ratios so the center subject and main copy stay clear.
- OBS Broadcast Overlay: Unify all camera presets (`full_frame`, `lower_third`, `corner_bug`, `guest_spotlight`, `rundown_schedule`, `sponsor_wall`) under a consistent Broadcast TV layout with a persistent top header (school identity left, horizontal Official Media Partner right), sleek dark-plum glass panels, and a slim 1-row rotating sponsor strip at the bottom.

## 0.2.7 - 2026-11-24

- Media Studio: Use rounded cream pill containers (`#FFF5D6` with subtle gold border) and cleaner spacing/padding around boxed sponsor logos in the canvas credits strip.

## 0.2.6 - 2026-11-24

- Media Studio (Mobile): Fix invisible uploaded video on iOS/Android by keeping the source `<video>` inside the viewport (`2x2px`, `opacity: 0.01`) instead of `-9999px` offscreen (preventing mobile WebKit/Blink compositor culling), forcing a 0.05s frame decode on `loadedmetadata`, and capturing/rendering a poster snapshot fallback during `probeVideo`.

## 0.2.5 - 2026-11-24

- Media Studio: Fix social media upload spinning/rejection by always transcoding `MediaRecorder` output (including Chrome/Safari fragmented MP4) to standard Constant Frame Rate (`30fps`), H.264 High@L4.1 (`yuv420p`, keyframe interval `60`), AAC 48kHz stereo, `+faststart` MP4.
- Media Studio: Keep a silent 48kHz Web Audio keep-alive stream connected during recording so `MediaRecorder` always emits continuous audio timestamps.

## 0.2.4 - 2026-11-24

- Media Studio: Fix video playback/export freezing around 10s by unlocking `<video>` synchronously on user gesture, guarding `onSeeked` against mid-playback state updates, and adding a playback stall recovery watchdog.
- Media Studio: Enlarge canvas typography (headline, subtitle, badge, footer, header, and sponsor labels) for crisp mobile readability.
- Media Studio: Enrich canvas and studio UI with ReactBits (`SplitText`, `StarBorder`, `AnimatedContent`, `AuroraBackground`) and Anime.js motion, plus animated corner filigrees, drifting golden stardust particles, and badge shimmer sweep.

## 0.2.3 - 2026-11-24

- Media Studio (Mobile iOS & Android): Fix blank video canvas & missing audio on mobile browsers by rendering the source `<video>` offscreen (`opacity-0` 1x1px) instead of `display: none`, forcing first-frame GPU decode on load, and attaching temporary probe `<video>` elements to `document.body` with `loadedmetadata` fallback.
- Media Studio (Mobile iOS & Android): Use native `<video>` audio playback in preview, `captureStream` audio mixing on Android/Desktop export (with Web Audio fallback for iOS Safari), and JPEG memory optimization for high-MP mobile camera photos.

## 0.2.2 - 2026-11-24

- Media Studio: Enable full cross-device video & photo support, including iPhone HEIC image decoding and H.264 (yuv420p) + AAC audio + faststart MP4 export for seamless QuickTime and iOS Safari playback.
- Media Studio: Restore video audio playback in both live canvas preview and exported MP4 files, with an instant mute/unmute toggle control.
- Media Studio: Unlock video duration limits (supporting clips from 0.5 seconds up to 30 minutes) without forced 10-second truncation.
- Media Studio: Add interactive video cropping, panning, and zoom via MediaCropBox with automatic poster frame extraction.
- Cloud Streaming: Fix YouTube "not receiving enough video" stream health warnings by correcting FLV timestamp pacing (setts monotonic advance) and enabling multi-threaded x264enc encoding.
- Cloud Streaming: Clean up audio resampling to prevent distortion and clicks during live OBS broadcasts.
- OBS Overlay: Enforce persistent horizontal layout for Official Media Partner brand pill across all viewport widths and enlarge sponsor typography for 1080p broadcasts.

- Replace the static fallback slate with an animated 1080p looping video (Anime.js timeline plus canvas stardust, aurora and orbital ring effects) served to the stream engine over an internal RTSP loop.
- Force square pixels (`pixel-aspect-ratio=1/1`) in the stream pipeline so YouTube receives a true 16:9 frame instead of a pillarboxed, squeezed picture.
- Fix choppy and distorted audio by keeping source timestamps, using gentler resampling, larger queues, and normalising the fallback WAV to 48 kHz stereo before mixing.
- Lower the default 1080p bitrate to 4800 kbps for steadier delivery on small VPS instances.
- Show the Official Media Partner label and logo side by side in OBS overlays and enlarge overlay text and sponsor logos for 1080p legibility.

## 0.2.0 - 2026-11-23

- Add cloud live streaming worker (`aversa44-stream`) with single-encode GStreamer and FFmpeg remuxing pipeline, seamless fallback slate, and automatic OBS disconnect/reconnect recovery.
- Add Live Kit cloud streaming management panel in Office dashboard (`/office/live-kit`) with encrypted YouTube stream key storage (AES-256-GCM), fallback WAV audio management, and real-time worker heartbeat telemetry.
- Support RTMP and SRT OBS ingestion with source credential verification and Tailscale network binding.
- Update Portainer stack deployment to coordinate web application, streaming worker, and PostgreSQL with shared cloud data volume.
- Enhance Media Studio with full Canva-aligned template suite and local audio generation workflows.
- Harden backend RBAC and add automated verification suite for cloud stream secrets and endpoints.

## 0.1.1 - 2026-11-23

- Protect office login, checkout, and wallet verification requests with server-validated Cloudflare Turnstile.
- Trust client IP addresses only from explicitly configured reverse proxies and add per-process request limits.
- Add Portainer and reverse proxy deployment examples and security verification checks.

## 0.1.0 - 2026-11-23

- Prepare reproducible CI, container builds and version-tagged releases.
- Update dependencies and build the server as a production JavaScript bundle.
- Consolidate duplicate creative credits while preserving their roles.
- Add citation metadata and MIT licensing for project code.

Historical changes before this changelog were not reconstructed as releases.
