# Share Square — QR Studio Design Specification

**Date:** 2026-12-06  
**Repository:** `Code-Box-Studios/share-square-qr-generator`  
**Status:** Draft for review

---

## 1. Intent & Why

**Share Square (`Share Square — QR Studio`)** is a zero-account, 100% browser-local QR code generator studio. Users enter any supported content (URLs, plain text, Wi-Fi credentials, email drafts, phone/SMS links, or vCard contact cards), customize visual styling and branding, verify live scannability, and immediately download print-ready SVG or high-resolution PNG files—or copy the rendered QR image directly to their clipboard—without creating an account, paying for redirects, or transmitting any payload to a server.

Existing free QR tools frequently hide high-resolution or SVG exports behind sign-up gates, wrap links in tracking redirects that expire, or allow invalid styling combinations (such as low contrast or oversized center logos without sufficient error correction) that silently fail to scan. Share Square puts control, instant visual feedback, and privacy first in a fast single-page studio.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Instant Live Rendering:** Typical re-renders complete in under 16 ms as the user edits payload fields, colors, shapes, logos, or captions.
- **Six Standards-Compliant Payload Types:** `URL`, `Text`, `Wi-Fi`, `Email`, `Phone / SMS`, and `Contact (vCard 3.0)` with real-time validation and an exact monospace readout of the encoded payload string.
- **Visual Customization Studio:**
  - 6 curated one-click style presets (`Classic Ink`, `Share Square`, `Soft Minimal`, `Forest Print`, `Midnight Dark`, `Warm Editorial`).
  - Solid or linear-gradient foreground (`0°`, `45°`, `90°`, `135°`), solid or transparent background, and one-click foreground/background color swap.
  - 4 data module styles (`square`, `rounded`, `dots`, `diamond`) and 3 corner finder eye styles (`square`, `rounded`, `circle`).
  - Adjustable quiet zone (`2–8` modules, default `4`) and error correction level (`L`, `M`, `Q`, `H`, default `M`).
  - Center logo overlay (`PNG`, `JPG`, `SVG`, `WebP`, max `2 MB`, scale `15%–30%`, default `22%`) with automatic error-correction lock to `H`, symmetric odd-module clear zone, and optional protective backing plate.
  - Optional caption frame (`none`, `bottom-pill`, `bottom-bar`, `card-frame`, max 32 characters) rendered directly inside the same unified SVG.
- **Live Scannability & Contrast Guard:** Real-time WCAG 2.1 contrast analysis (evaluating worst-case stops on gradients), quiet-zone checks, polarity inversion detection, and logo density warnings.
- **Lossless & High-DPI Local Export:** Unified SVG download, aspect-ratio-preserving PNG rasterization (`512`, `1024`, `2048`, `4096` px width), and one-click PNG clipboard copy.
- **Local-Only History & Theme Persistence:** Clearable `localStorage` recent history (up to 12 items) with safe quota guards, plus persistent light/dark/system theme switching.

### Non-Goals
- User accounts, authentication, cloud sync, or backend databases.
- Dynamic QR links, URL shorteners, or scan analytics/tracking.
- Bulk CSV generation, PDF export, or server-rendered per-type SEO landing pages.

### Anti-Goals
- Silently producing unscannable QR codes (for example, adding a center logo without upgrading error correction to `H`, or allowing sub-3:1 foreground/background contrast without an explicit warning/error state).
- Divergent preview vs. SVG export vs. PNG export pipelines that cause framing, gradients, or logos to shift between preview and download.
- External font/image dependencies inside exported SVGs that break offline rendering or taint `<canvas>` during PNG rasterization.
- Cramped forms that push the QR preview below the fold on desktop or mobile.
- Native browser `<select>` elements for pick-one selectors or native HTML `title` tooltips on icon buttons.

---

## 3. Global Constraints

- **Runtime & Tooling:** Node `24+`, `pnpm` `12+`, Vite `6+`, React `19`, TypeScript `5+` (strict mode), Tailwind CSS v4 (`@tailwindcss/vite`), `shadcn/ui` (copy-in primitives under `src/components/ui/`), Lucide icons (`lucide-react`), Vitest + React Testing Library.
- **Zero Post-Load Network Calls:** After initial static asset load, all QR matrix computation, SVG generation, PNG rasterization, clipboard writes, and history storage execute 100% client-side with zero network calls and zero telemetry.
- **UI Interaction Standards:**
  - Pick-one dropdowns (such as PNG export resolution or mobile content type selector) use searchable `Popover` + `Command` (`cmdk`), never plain `<select>`.
  - Every icon-only button uses `shadcn/ui` `Tooltip` (never native HTML `title`).
  - Show/hide transitions respect `prefers-reduced-motion`; validation messages and scannability banners reserve space or transition cleanly without unexpected layout shifts.
  - Clickable history rows, presets, and shape cards support keyboard activation (`Enter`/`Space`) and visible focus rings (`focus-visible:ring-2`).
- **Empty & Error States `(Design call)`:**
  - **Initial Load:** The studio initializes on the `URL` tab pre-filled with `"https://example.com"` and the `Share Square` preset active so visitors see a working, scannable QR code immediately on first paint.
  - **Per-Tab Draft Persistence:** Switching between `URL`, `Text`, `Wi-Fi`, `Email`, `Phone`, and `Contact` preserves each tab's unsaved form fields in memory (`draftsByType`) for the session.
  - **Unrenderable States (`!payloadResult.ok` or `PAYLOAD_TOO_LONG`):** While a user is mid-edit on an invalid field (such as a partial email or empty Wi-Fi SSID) or exceeds byte capacity, `Download PNG`, `Download SVG`, and `Copy Image` are disabled. If a prior valid QR SVG exists for the current session, the stage displays it dimmed (`opacity-35`) behind a crisp non-shifting validation overlay explaining why export is paused; if no valid prior QR exists, a fixed-aspect empty placeholder card displays instead.
  - **Renderable Low-Contrast States (`scannability.status === 'error'` with valid matrix):** Export buttons remain enabled so users are never blocked from downloading custom artwork, while the Scannability badge displays a prominent `Won't scan` rose error state (`contrastRatio < 3.0` or `quietZone < 2`).
  - **Header Reset:** Clicking `Reset` restores default content drafts, returns to the `Share Square` preset, clears any uploaded logo, and triggers a toast with a one-click `Undo` action restoring the prior studio snapshot.
- **Git Workflow:** Code Box Studios policy applies — work directly on `main`, never push automatically, and never add AI `Co-Authored-By` trailers or footers.

---

## 4. Approaches Considered

| Criterion | Approach 1 (Selected): Vite + Custom Pure-TS SVG/Canvas Renderer over `qrcode` | Approach 2: Next.js App Router (Static Export) + Custom Renderer | Approach 3: Vite + `qr-code-styling` + Separate Frame Compositor |
|---|---|---|---|
| **Matrix Generation** | `qrcode` ISO-18004 bit matrix only | `qrcode` ISO-18004 bit matrix only | `qr-code-styling` internal canvas/svg engine |
| **Rendering & Export Pipeline** | Single pure-TS SVG string powers preview, SVG download, and Canvas PNG export | Same unified SVG pipeline | Two pipelines (library canvas/svg + separate wrapper for caption frames) |
| **Preview / Export Parity** | Exact 1:1 parity across preview, SVG, and PNG | Exact 1:1 parity | Subtle differences possible between DOM preview and exported frame composite |
| **Unit Testability** | Pure functions testable in Node/Vitest without DOM canvas hacks | Pure functions testable, extra `"use client"` boundary overhead | Tied to browser canvas/DOM internals |
| **Build & Footprint** | Fastest static SPA build; zero framework ceremony | Extra SSR/App Router routing overhead unused by a single-page tool | Larger third-party wrapper dependency |

**Decision:** Approach 1 gives complete deterministic control over module geometry, symmetric logo cutouts, caption framing, and WCAG checking while keeping preview, SVG export, and high-DPI PNG rasterization driven by a single pure function.

---

## 5. Functional & Technical Specification

### 5.1 Payload Encoders (`src/lib/qr/payloads.ts`)

All payload modes share a typed discriminated union (`QrContentInput`) and compile via `encodeQrPayload(input: QrContentInput): PayloadEncodeResult` returning either `{ ok: true; payload: string }` or `{ ok: false; fieldErrors: Record<string, string>; message: string }`.

1. **`url`**
   - Input: `{ type: 'url'; url: string }`
   - Rules: Trim outer whitespace. Reject empty input or any ASCII control character (`[\x00-\x1F\x7F]`). If input already begins with an explicit URI scheme (`^[a-zA-Z][a-zA-Z0-9+.-]*:`), preserve verbatim (so `http://`, `https://`, `app://`, etc. work untouched). Otherwise, if the string contains `.` and no whitespace, prepend `https://`. If it still fails basic whitespace/empty checks, return a field error.
   - Example: `"codeboxstudios.dev"` encodes to `"https://codeboxstudios.dev"`.
2. **`text`**
   - Input: `{ type: 'text'; text: string }`
   - Rules: Require at least 1 character (`text.length > 0` after checking non-empty; internal newlines and spaces preserved verbatim as UTF-8).
3. **`wifi`**
   - Input: `{ type: 'wifi'; ssid: string; password: string; encryption: 'WPA' | 'WEP' | 'nopass'; hidden: boolean }`
   - Format: `WIFI:T:<encryption>;S:<escapeWifi(ssid)>;[P:<escapeWifi(password)>;]H:<true|false>;;`
   - Escaping (`escapeWifi`): Escape `\`, `;`, `,`, `"`, and `:` by prefixing `\`.
   - Rules: Require non-empty `ssid`. Omit the `P:...;` segment completely when `encryption === 'nopass'`. Require non-empty `password` when `encryption !== 'nopass'`.
4. **`email`**
   - Input: `{ type: 'email'; to: string; subject: string; body: string }`
   - Format: `mailto:<trimmedTo>[?subject=<encodeURIComponent(subject)>&body=<encodeURIComponent(body)>]`
   - Rules: Require `to` matching `^[^\s@]+@[^\s@]+\.[^\s@]+$`. Omit `subject` and `body` query params when empty after trimming. Join present query parameters with `?` and `&` cleanly.
5. **`phone`**
   - Input: `{ type: 'phone'; mode: 'call' | 'sms'; phone: string; message: string }`
   - Sanitization: Strip spaces, parentheses, hyphens, and dots from `phone`, preserving an optional leading `+` and digits (`0-9`).
   - Validation: Require at least 3 numeric digits after sanitization.
   - Format:
     - `'call'`: `tel:<sanitized>`
     - `'sms'`: `SMSTO:<sanitized>:<message>` (universally recognized by both iOS Camera and Android scanners; preserves empty `<message>` if blank, i.e., `SMSTO:+15551234567:`).
6. **`vcard`**
   - Input: `{ type: 'vcard'; firstName: string; lastName: string; organization: string; title: string; phone: string; email: string; website: string; note: string }`
   - Validation: Require at least one of `firstName`, `lastName`, or `organization` to be non-empty after trimming.
   - Format (RFC 2426 vCard 3.0 with `\r\n` line endings):
     ```text
     BEGIN:VCARD
     VERSION:3.0
     N:<esc(lastName)>;<esc(firstName)>;;;
     FN:<esc(fullName)>
     [ORG:<esc(organization)>]
     [TITLE:<esc(title)>]
     [TEL;TYPE=CELL:<sanitizedOrTrimmedPhone>]
     [EMAIL;TYPE=INTERNET:<trimmedEmail>]
     [URL:<trimmedWebsite>]
     [NOTE:<esc(note)>]
     END:VCARD
     ```
   - `fullName`: Join trimmed `[firstName, lastName].filter(Boolean).join(' ')` or fallback to trimmed `organization`.
   - `esc`: Escape `\` -> `\\`, `;` -> `\;`, `,` -> `\,`, and newlines (`\r\n` / `\r` / `\n`) -> `\n`.

---

### 5.2 Matrix Engine & Logo Clear Zone (`src/lib/qr/matrix.ts`)

Uses `QRCode.create(payload, { errorCorrectionLevel: effectiveEc })` strictly for ISO-18004 matrix generation.

- **Effective Error Correction Level:**
  - When `logo !== null`: `effectiveEc` is forced to `'H'` (30% codeword recovery capacity), regardless of user's stored manual selection, so clearing modules under the center logo never compromises scan reliability.
  - When `logo === null`: `effectiveEc` uses the user's selected `'L' | 'M' | 'Q' | 'H'` (default `'M'`).
- **Byte Capacity Guard:**
  - Measure exact UTF-8 byte length via `new TextEncoder().encode(payload).length`.
  - ISO-18004 maximum binary byte capacities: `L: 2953`, `M: 2331`, `Q: 1663`, `H: 1273`.
  - If `QRCode.create` throws due to capacity overflow (or byte length exceeds the cap for `effectiveEc`), return `{ ok: false; code: 'PAYLOAD_TOO_LONG'; byteLength: number; maxBytes: number; effectiveEc: ErrorCorrectionLevel }`.
- **Finder Pattern Coordinates:**
  - Top-left: `r < 7 && c < 7`
  - Top-right: `r < 7 && c >= size - 7`
  - Bottom-left: `r >= size - 7 && c < 7`
- **Symmetric Odd-Module Logo Clear Zone:**
  - Every QR matrix has an odd module dimension `N = 21 + 4 * (version - 1)`.
  - Clamp `logo.scale` to `[0.15, 0.30]` (default `0.22`).
  - Compute `rawModules = Math.ceil(N * clampedScale)`. If `rawModules` is even, increment by `1` (`clearModules = rawModules % 2 === 0 ? rawModules + 1 : rawModules`) so the clear zone centers exactly on module `(N - 1) / 2`.
  - Bounds: `start = (N - clearModules) / 2`, `end = start + clearModules - 1`.
  - Any module `(r, c)` inside `[start, end] × [start, end]` is marked `isLogoClearZone = true` unless it belongs to a finder pattern (guaranteeing finder patterns are never clipped even on minimal version-1 matrices).
  - At max `0.30` scale on a typical matrix, the cleared square covers at most ~9% of total modules (well within EC `H`'s 30% recovery budget).

---

### 5.3 Scannability & WCAG Contrast Engine (`src/lib/qr/scannability.ts`)

Pure analysis function `analyzeScannability(params)` returning `{ status: 'good' | 'warning' | 'error'; contrastRatio: number; invertedPolarity: boolean; effectiveEc: ErrorCorrectionLevel; issues: ScannabilityIssue[] }`.

- **WCAG 2.1 Relative Luminance & Contrast Ratio:**
  - Normalize `#RRGGBB` (or 3-digit `#RGB`) hex colors to sRGB channels `[0..1]`, linearize (`c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4`), compute `L = 0.2126*R + 0.7152*G + 0.0722*B`.
  - Contrast ratio = `(Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)`.
  - **Gradient Handling:** When `fgGradientEnabled` is true, compute contrast ratio for **both** `fgColor` vs `bgColor` and `fgColorEnd` vs `bgColor`, and take `Math.min(ratioStart, ratioEnd)` as `contrastRatio` so a light gradient tail never masks a failing scan.
- **Status Classification Rules:**
  - **`error`** if any of:
    1. Payload encoding failed or matrix overflowed (`PAYLOAD_TOO_LONG`).
    2. `quietZone < 2` modules.
    3. `!transparentBg && contrastRatio < 3.0`.
  - **`warning`** (if not `error`) if any of:
    1. `!transparentBg && contrastRatio < 4.5` (range `3.0–4.49`).
    2. `!transparentBg && L(fgWorstStop) > L(bg)` (`invertedPolarity = true` — some legacy scanners struggle with light-on-dark codes).
    3. `transparentBg === true` ("Transparent background — ensure dark contrast against your final placement surface").
    4. `logo !== null && matrix.version >= 15` (high density + center logo may need larger print size).
    5. `quietZone < 4` (standard ISO recommended quiet zone is `>= 4` modules).
  - **`good`** otherwise (`contrastRatio >= 4.5`, dark-on-light, `quietZone >= 4`, no payload/density warnings).

---

### 5.4 Unified Deterministic SVG Renderer (`src/lib/qr/render-svg.ts`)

`renderQrSvg(matrix: QrMatrixResult, style: QrStyleConfig): string` produces a self-contained SVG document string with zero external font/image/network references. This single function drives:
1. The live DOM preview (`dangerouslySetInnerHTML` or safe React SVG container from pure sanitized output / parsed SVG element — no unescaped user strings).
2. The `.svg` file download.
3. The source input for Canvas PNG rasterization and clipboard copy.

#### Coordinate System & Geometry
- Base module unit = `10` SVG user units.
- `qrModules = matrix.size + 2 * style.quietZone`
- `qrSize = qrModules * 10`
- Origin offset for matrix cells: `offset = style.quietZone * 10`.

#### Frame Layout Geometry `(Design call: layering & transparent behavior)`
- **`none`**: `viewBox="0 0 ${qrSize} ${qrSize}"`, QR fills `(0, 0, qrSize, qrSize)`. When `transparentBg === false`, a `<rect>` fills the full `viewBox` with `style.bgColor`; when `transparentBg === true`, no background rectangle is emitted behind the QR matrix.
- **`bottom-bar`**:
  - `barHeight = Math.max(54, Math.round(qrSize * 0.16))`
  - `totalWidth = qrSize`, `totalHeight = qrSize + barHeight`
  - QR background (`(0, 0, qrSize, qrSize)`) uses `style.bgColor` (or transparent if `transparentBg === true`). Bottom bar (`(0, qrSize, qrSize, barHeight)`) is always filled solidly with `style.frameColor` so the caption remains legible even over transparent backgrounds.
- **`bottom-pill`**:
  - `extraHeight = Math.max(58, Math.round(qrSize * 0.18))`
  - `totalWidth = qrSize`, `totalHeight = qrSize + extraHeight`
  - Full `totalWidth × totalHeight` backdrop fills with `style.bgColor` (or remains transparent when `transparentBg === true`). Centered pill (`height = Math.round(extraHeight * 0.68)`, `rx = pillHeight / 2`, width clamped cleanly between `54%` and `86%` of `qrSize`) always fills with `style.frameColor` and centered caption text.
- **`card-frame`**:
  - `pad = 20`, `footerHeight = Math.max(56, Math.round(qrSize * 0.16))`
  - `totalWidth = qrSize + pad * 2`, `totalHeight = qrSize + pad * 2 + footerHeight`
  - Outer rounded card (`rx = 24`) draws a `2px` border stroke using `style.frameColor` and fills the card interior behind the QR area `(0, 0, totalWidth, qrSize + pad * 2)` with `style.bgColor` (or transparent when `transparentBg === true`).
  - Bottom footer band `(0, qrSize + pad * 2, totalWidth, footerHeight)` (with bottom corners rounded `rx = 24` clipped to the outer card shape) is filled solidly with `style.frameColor`, ensuring caption text contrast calculated against `style.frameColor` always matches the actual surface behind the text.

#### Caption Text Handling `(Design call: empty caption behavior)`
- `frame.text` trimmed, max `32` characters. If `frame.type !== 'none'` and `frame.text.trim() === ''`, the frame geometry (bar, empty pill, or footer band) still renders cleanly without emitting an empty `<text>` node (avoiding layout jumps while typing).
- Always strictly XML-escaped (`&` -> `&amp;`, `<` -> `&lt;`, `>` -> `&gt;`, `"` -> `&quot;`, `'` -> `&apos;`).
- Font family: `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`, `font-weight="600"`.
- Font size scales dynamically based on `qrSize` and `caption.length` (`baseFont = qrSize * 0.068`; if `caption.length > 18`, scale down proportionally so up to 32 characters fit inside pill/bar widths without horizontal clipping).
- Text fill color automatically chooses `#FFFFFF` or `#09090B` based on highest WCAG contrast against `style.frameColor`.

#### Finder Eyes (`3` corners)
Rendered cleanly as unified vector geometry for outer 7×7 ring (1-module stroke) and inner 3×3 core:
- **`square`**: crisp 90° outer ring and solid 3×3 square core.
- **`rounded`**: rounded outer ring (`rx = 16`, inner cutout `rx = 8`) and rounded inner 3×3 core (`rx = 7`).
- **`circle`**: circular outer ring (`r = 35` centered at `+35, +35`, `stroke-width = 10` on `r = 30`) and circular inner core (`r = 15`).

#### Data Modules (`!isFinder && !isLogoClearZone`)
- **`square`**: `10.06 × 10.06` rect at `(x - 0.03, y - 0.03)` — slight subpixel overlap eliminates hairline seams when scaled or rasterized.
- **`rounded`**: `9.2 × 9.2` rect at `(x + 0.4, y + 0.4)` with `rx="2.6"`.
- **`dots`**: `<circle cx="${x + 5}" cy="${y + 5}" r="4.3" />`.
- **`diamond`**: 4-point polygon centered in cell (`(x+5,y+0.4) (x+9.6,y+5) (x+5,y+9.6) (x+0.4,y+5)`).

#### Foreground Fill & Gradient
- Solid: `fill="${validatedHex(style.fgColor)}"`.
- Linear gradient (`style.fgGradientEnabled === true`): `<defs><linearGradient id="ss-fg-grad" gradientUnits="userSpaceOnUse" x1="..." y1="..." x2="..." y2="...">` spanning `(offset, offset)` to `(offset + matrix.size * 10, offset + matrix.size * 10)` rotated according to `fgGradientAngle` (`0 | 45 | 90 | 135`). All data modules and finder patterns reference `fill="url(#ss-fg-grad)"` (and stroke for circle finder ring).

#### Center Logo Overlay
- Strict data URL validation before embedding: `logo.dataUrl` must match `/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/`. Non-matching strings are rejected and never interpolated into SVG.
- Optional protective backing plate (`logo.showBadge === true`): rounded square filling the clear zone (`rx = clearPx * 0.22`) using `style.transparentBg ? '#FFFFFF' : style.bgColor` with subtle inset padding around the image (`inset = clearPx * 0.14`).
- Embedded `<image href="${logo.dataUrl}" ... preserveAspectRatio="xMidYMid meet" clip-path="url(#ss-logo-clip)" />` using deterministic `<clipPath id="ss-logo-clip">`.

---

### 5.5 Curated Presets (`src/lib/qr/presets.ts`)

| # | Name | Foreground | Background | Dot / Eye | Frame (`frameColor` / Default Caption) | Quiet Zone |
|---|---|---|---|---|---|---|
| 1 | `Classic Ink` | `#09090B` | `#FFFFFF` | `square` / `square` | `none` (`#09090B` / `""`) | `4` |
| 2 | `Share Square` | `#4F46E5` -> `#7C3AED` (`135°`) | `#FFFFFF` | `rounded` / `rounded` | `bottom-pill` (`#4F46E5` / `"Scan me"`) | `4` |
| 3 | `Soft Minimal` | `#1E293B` | `#F8FAFC` | `dots` / `circle` | `card-frame` (`#1E293B` / `"Scan to open"`) | `4` |
| 4 | `Forest Print` | `#065F46` | `#FFFFFF` | `rounded` / `rounded` | `bottom-bar` (`#065F46` / `"Connect"`) | `4` |
| 5 | `Midnight Dark` | `#F8FAFC` | `#0F172A` | `rounded` / `rounded` | `card-frame` (`#1E293B` / `"Share Square"`) | `4` |
| 6 | `Warm Editorial` | `#292524` | `#FFFBEB` | `diamond` / `rounded` | `bottom-pill` (`#292524` / `"Learn more"`) | `4` |

**Preset Application Rules `(Design call)`:**
- Applying a preset updates colors, gradient settings, dot style, eye style, frame type, `frameColor`, and quiet zone.
- Uploaded `logo` is preserved across preset switches (and effective EC remains `'H'` while a logo is attached).
- If the user has not customized `frame.text` (i.e., `frame.text` is empty or matches any preset's default caption), `frame.text` updates to the selected preset's default caption; if the user typed custom caption text, that text is preserved (hidden while `Classic Ink` sets `frame.type = 'none'`, restored when switching back to a framed preset).
- Switching manually from `frame.type = 'none'` to any framed option in the Frame tab populates `"Scan me"` if `frame.text` is empty.

---

### 5.6 Export Pipeline (`src/lib/qr/export.ts`)

- **Export Filename Format:** `share-square-<contentType>-<YYYYMMDD-HHmmss>.<svg|png>` (local wall-clock timestamp).
- **SVG Download (`downloadSvg`):** Creates `new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })`, triggers anchor download via `URL.createObjectURL`, and revokes object URL cleanly.
- **PNG Rasterization (`svgToPngBlob(svgString: string, targetWidth: 512 | 1024 | 2048 | 4096): Promise<Blob>`):**
  - Parses SVG `viewBox="0 0 W H"` to extract exact intrinsic width `W` and height `H` (throws typed error if missing/invalid).
  - Computes `targetHeight = Math.round(targetWidth * (H / W))` so framed QRs (`bottom-pill`, `bottom-bar`, `card-frame`) export without vertical squashing or distortion.
  - Encodes SVG via `URL.createObjectURL(svgBlob)` into an offscreen `HTMLImageElement` (`crossOrigin` unnecessary for local blob, wait `img.onload` / `img.decode()`), draws onto `<canvas width={targetWidth} height={targetHeight}>`, converts via `canvas.toBlob(..., 'image/png')`, and revokes URL.
- **Clipboard Copy (`copyPngToClipboard`):**
  - Generates a `1024px` PNG `Blob` and calls `navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])`.
  - Returns a typed status: `{ ok: true } | { ok: false; reason: 'unsupported' | 'denied' | 'error' }` so the UI shows actionable toast feedback (for example, prompting download if clipboard permissions are blocked).

---

### 5.7 Local History & Theme Persistence (`src/lib/qr/storage.ts`)

- **History Storage Key:** `share-square:history:v1`
- **Limit:** Maximum `12` entries, ordered newest first (`createdAt` ISO timestamp).
- **Entry Shape:** `{ id: string; createdAt: string; label: string; content: QrContentInput; style: QrStyleConfig; logoOmitted?: boolean }`
- **Quota & Corruption Safety:**
  - `loadHistory()` wraps `JSON.parse` in `try/catch` and validates every item structurally; invalid items are discarded silently so corrupted storage never crashes the app.
  - If `style.logo?.dataUrl.length > 150_000`, strip `logo` from the saved history snapshot and mark `logoOmitted: true` (preventing large base64 uploads from exhausting `localStorage`).
  - If `localStorage.setItem` throws `QuotaExceededError` (or any storage write error), prune oldest items progressively and retry once; if still failing, fail gracefully without throwing an uncaught UI error.
- **Deduplication:** Saving an entry whose serialized `(content, style)` matches the top entry refreshes its timestamp instead of creating duplicates.
- **When Saved:** Explicitly when the user downloads SVG, downloads PNG, or copies PNG to clipboard (never spamming history on every keystroke).
- **Theme Storage Key:** `share-square:theme` (`'light' | 'dark' | 'system'`, default `'system'`). An inline `<script>` in `index.html` reads `share-square:theme` (and `prefers-color-scheme`) synchronously before first paint to set `.dark` on `<html>` without flash of wrong theme.

---

## 6. UI/UX Layout & Design System

### Design Tokens
- **Light Mode:** Background `#FAFAFA`, Card `#FFFFFF`, Muted Surface `#F4F4F5`, Text Primary `#09090B`, Text Muted `#71717A`, Border `#E4E4E7`, Primary Accent `#4F46E5` (Indigo 600) with Hover `#4338CA`.
- **Dark Mode:** Background `#09090B`, Card `#111114`, Muted Surface `#18181B`, Text Primary `#FAFAFA`, Text Muted `#A1A1AA`, Border `#27272A`, Primary Accent `#818CF8` (Indigo 400) with Indigo 500 button surface `#6366F1` and crisp `#FFFFFF` button text.
- **Semantic Status Tokens:**
  - Good (`Scan-ready`): Emerald (`#059669` light / `#34D399` dark)
  - Warning (`Check scan`): Amber (`#D97706` light / `#FBBF24` dark)
  - Error (`Won't scan`): Rose (`#E11D48` light / `#FB7185` dark)
- **Typography:** `Inter` / system geometric sans-serif for UI; `JetBrains Mono` / monospace for hex codes, byte counters, and encoded payload readouts.

### Layout Structure
- **Sticky Top Header (`56px` height):**
  - Left: Geometric Share Square SVG brand mark + `Share Square` wordmark + `QR Studio` badge.
  - Right: `History` button (with item count badge, opens floating `Dialog`), `Reset` button (with `Tooltip`), and `Light / Dark` theme toggle button (with `Tooltip` and accessible `aria-label`).
- **Main Studio Grid (`max-w-[1280px]` centered):**
  - **Desktop (`lg:` >= 1024px):** Asymmetric 2-column grid `grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.95fr)` with `24px` gap. Left column houses Content Editor + Customize Panel; Right column is `sticky top-20` housing the Preview & Export Dock.
  - **Mobile / Narrow (`< 1024px`):** Single-column layout ordered with the live Preview & Quick Export Dock pinned cleanly first (collapsible or compact) followed by Content Editor and Customize Panel so users always see immediate feedback.
- **Component Mapping (`shadcn/ui`):**
  - **Content Card:** Segmented type tabs on desktop (`URL`, `Text`, `Wi-Fi`, `Email`, `Phone`, `Contact`) + searchable `Popover` + `Command` (`SearchableSelect`) type picker accessible on mobile and narrow widths; dynamic fieldsets with fixed-height validation message slots.
  - **Customize Card:** Top row of 6 visual preset cards (`PresetSelector`, keyboard accessible) + 5 `Tabs` (`Style`, `Colors`, `Logo`, `Frame`, `Advanced`):
    - `Style`: Visual button-cards with inline mini-SVG previews for dot shape (`square`, `rounded`, `dots`, `diamond`) and eye shape (`square`, `rounded`, `circle`).
    - `Colors`: Native `<input type="color">` swatch paired with validated hex text input (`fgColor`, `fgColorEnd`, `bgColor`), gradient toggle + `SearchableSelect` angle picker (`0°`, `45°`, `90°`, `135°`), transparent background `Switch`, and Swap Colors icon button (`Tooltip`).
    - `Logo`: Drag/click file dropzone (`PNG/JPG/SVG/WebP <= 2 MB`, FileReader -> base64 data URL), Remove Logo button, Size `Slider` (`15–30%`), Protective Badge `Switch`, plus non-dismissible info note explaining automatic Error Correction `H` lock.
    - `Frame`: 4 visual frame cards (`None`, `Bottom Pill`, `Bottom Bar`, `Card Frame`), caption `Input` (max 32 chars + live character count), frame color swatch + hex input.
    - `Advanced`: Error correction segmented selector (`L`, `M`, `Q`, `H`, disabled with badge `"Locked to H for logo"` when logo active) + Quiet Zone `Slider` (`2–8` modules).
  - **Preview & Export Dock:**
    - Header row: Live Scannability Pill (icon + contrast ratio + status text, e.g. `16.4:1 • Scan-ready`; expandable detail drawer/panel showing all active warnings/errors without pushing layout down abruptly) + matrix metadata (`v2 • 25×25 • EC M`).
    - QR Stage: Centered crisp stage with subtle checkerboard backdrop automatically revealed when `transparentBg` is active.
    - Encoded Payload Readout: Monospace truncated/scrollable `<pre>` showing exact encoded output + one-click Copy Payload button (`Tooltip`).
    - Export Bar: Primary `Download PNG` button paired with `SearchableSelect` resolution dropdown (`512px`, `1024px`, `2048px`, `4096px`), secondary `Download SVG` button, and `Copy Image` button.
    - Trust Footer: `"Generated 100% in your browser — nothing is uploaded or tracked."`
  - **History Dialog:** Floating `Dialog` listing up to 12 saved items (each showing live mini QR thumbnail or style badge, content type pill, label, timestamp, keyboard-selectable load trigger, and delete button) plus `Clear All` action.

---

## 7. What Is Left to the Builder

- Exact toast notification wording (using `sonner`) and empty-state phrasing inside History Dialog and Logo Dropzone.
- Micro-transition timings (while honoring `prefers-reduced-motion`).
- Vite manual chunk splitting or build compression settings if needed for bundle optimization.
