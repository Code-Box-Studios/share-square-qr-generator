# Share Square QR Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-account, 100% browser-local QR generator studio (`Share Square — QR Studio`) supporting 6 structured payload types, rich styling, center logo overlay, caption framing, live WCAG scannability analysis, SVG/PNG/clipboard export, and local-only history.

**Architecture:** A Vite + React + TypeScript single-page app centered around pure, DOM-free core modules (`payloads.ts`, `matrix.ts`, `scannability.ts`, `render-svg.ts`, `presets.ts`, `export.ts`, `storage.ts`). One deterministic `renderQrSvg` function drives the live preview, `.svg` download, and offscreen `<canvas>` PNG rasterizer/clipboard copy, eliminating preview-vs-export drift.

**Tech Stack:** Node 24+, `pnpm` 12+, Vite 6+, React 19, TypeScript 5+ (strict), Tailwind CSS v4 (`@tailwindcss/vite`), `shadcn/ui` (`src/components/ui/*`), `lucide-react`, `cmdk`, `sonner`, `qrcode` (matrix engine only), Vitest + `@testing-library/react`.

**Spec:** [2026-12-06-share-square-qr-generator-design.md](file:///home/jess/Documents/cbs/share-square-qr-generator/docs/superpowers/specs/2026-12-06-share-square-qr-generator-design.md)

## Global Constraints

- Zero network requests or telemetry after initial static asset load.
- Work directly on `main` (Code Box Studios repository policy); never push automatically; never append AI `Co-Authored-By` trailers or footers.
- All pick-one dropdowns (PNG export resolution, gradient angle, mobile content type picker) must use searchable `Popover` + `Command` (`cmdk`), never plain `<select>`.
- All icon-only buttons must use `shadcn/ui` `Tooltip`, never native HTML `title` attributes.
- Animations must respect `prefers-reduced-motion`; validation hints and status banners must avoid layout shifts.
- Clickable cards, preset tiles, and history items must support keyboard activation (`Enter`/`Space`) and visible `focus-visible` rings.
- Quiet zone range `2–8` modules (default `4`); logo scale range `15%–30%` (default `22%`, max upload `2 MB`); caption max length `32` characters; history max `12` entries (`share-square:history:v1`); theme key `share-square:theme`.

## Review Focus

1. **Wi-Fi special characters breaking scanner parsing:** SSID or password containing `\`, `;`, `,`, `"`, or `:` must be backslash-escaped, and `P:...;` omitted when `encryption === 'nopass'` — pinned to Task 2 (`src/lib/qr/__tests__/payloads.test.ts`).
2. **Payload byte overflow when center logo locks error correction to `H`:** `UTF-8` byte count exceeding EC `H` max (`1273` bytes) must return `{ ok: false, code: 'PAYLOAD_TOO_LONG' }` instead of throwing an uncaught exception in preview — pinned to Task 3 (`src/lib/qr/__tests__/matrix.test.ts`).
3. **Non-square framed QR stretching on PNG export and XML injection/clipping in captions:** `svgToPngBlob` must compute `targetHeight = Math.round(targetWidth * (H / W))` from SVG `viewBox`, and `renderQrSvg` must XML-escape `< > & " '` and clamp/scale 32-char captions — pinned to Task 5 (`src/lib/qr/__tests__/render-svg.test.ts`) and Task 6 (`src/lib/qr/__tests__/export.test.ts`).
4. **Oversized logos or full `localStorage` causing `QuotaExceededError`, or unsafe image data URLs injecting SVG markup:** Logos `> 150,000` chars must be omitted from saved history (`logoOmitted: true`) with iterative oldest-item pruning on `QuotaExceededError`, and `renderQrSvg` must reject any non-matching logo `dataUrl` — pinned to Task 5 (`src/lib/qr/__tests__/render-svg.test.ts`) and Task 6 (`src/lib/qr/__tests__/storage.test.ts`).
5. **Linear gradient with high-contrast start stop and low-contrast end stop:** `analyzeScannability` must evaluate both `fgColor` and `fgColorEnd` against `bgColor` and report the minimum contrast ratio — pinned to Task 4 (`src/lib/qr/__tests__/scannability.test.ts`).

---

## File Structure

| File | Responsibility |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts` | Vite + React + Tailwind v4 + strict TS + Vitest configuration |
| `index.html`, `src/index.css`, `src/lib/utils.ts` | Pre-paint `.dark` theme loader script, Tailwind v4 design tokens, `cn()` utility |
| `src/components/ui/*` | Copy-in `shadcn/ui` primitives (`button`, `card`, `command`, `dialog`, `input`, `label`, `popover`, `slider`, `sonner`, `switch`, `tabs`, `textarea`, `tooltip`) |
| `src/lib/qr/types.ts` | Shared discriminated unions and interfaces across all QR modules and UI hooks |
| `src/hooks/use-theme.ts` | Theme state (`'light' \| 'dark' \| 'system'`) synced with `share-square:theme` and `<html>` `.dark` class |
| `src/lib/qr/payloads.ts` | Encoders & validators for `url`, `text`, `wifi`, `email`, `phone`, `vcard` |
| `src/lib/qr/matrix.ts` | `qrcode` ISO-18004 matrix wrapper, capacity guard, finder mask, symmetric odd-module logo clear zone |
| `src/lib/qr/scannability.ts` | WCAG 2.1 relative luminance/contrast math (gradient-aware) & scannability status classification |
| `src/lib/qr/presets.ts` | 6 curated style presets and preset-merge helper preserving user logo & custom caption |
| `src/lib/qr/render-svg.ts` | Unified pure-TS SVG renderer (dots, eyes, gradients, logo badge/clip, 4 frame modes, XML escaping) |
| `src/lib/qr/export.ts` | Timestamped filenames, SVG download, aspect-preserving `<canvas>` PNG rasterizer, clipboard copy |
| `src/lib/qr/storage.ts` | Defensive `localStorage` history persistence (`share-square:history:v1`, 12-item cap, quota pruning) |
| `src/hooks/use-qr-studio.ts` | Central studio state: per-tab draft map, style/preset updates, undoable reset, live pipeline memoization |
| `src/components/searchable-select.tsx` | Reusable accessible `Popover` + `Command` (`cmdk`) pick-one selector |
| `src/components/header.tsx` | Sticky 56px header with geometric Share Square mark, History trigger, Undoable Reset, Theme toggle |
| `src/components/content-forms.tsx` | 6-mode tab switcher (+ mobile searchable selector) and validated input forms |
| `src/components/style-panel.tsx` | 6 preset cards + 5 customization tabs (`Style`, `Colors`, `Logo`, `Frame`, `Advanced`) |
| `src/components/preview-dock.tsx` | Sticky preview stage, scannability pill/details, dimmed invalid overlay, payload readout, export bar |
| `src/components/history-dialog.tsx` | Floating `Dialog` showing local saved items with keyboard selection, delete, and clear all |
| `src/App.tsx`, `src/main.tsx` | Main studio layout, `<TooltipProvider>`, `<Toaster />`, responsive mobile/desktop grid |

---

### Task 1: Project Scaffold, Tooling, Tailwind v4, `shadcn/ui`, Theme Foundation & Core Types

**Files:**
- Create: `package.json`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `index.html`
- Create: `src/index.css`
- Create: `src/lib/utils.ts`
- Create: `src/lib/qr/types.ts`
- Create: `src/hooks/use-theme.ts`
- Create: `src/components/ui/*` (`button`, `card`, `command`, `dialog`, `input`, `label`, `popover`, `slider`, `sonner`, `switch`, `tabs`, `textarea`, `tooltip`)
- Test: `src/hooks/__tests__/use-theme.test.ts`

**Interfaces:**
- Consumes: browser `localStorage` (`share-square:theme`) and `window.matchMedia('(prefers-color-scheme: dark)')`.
- Produces:
  - `src/lib/qr/types.ts`: `QrContentType`, `QrContentInput`, `PayloadEncodeResult`, `ErrorCorrectionLevel`, `DotStyle`, `EyeStyle`, `FrameStyle`, `GradientAngle`, `QrLogoConfig`, `QrFrameConfig`, `QrStyleConfig`, `QrMatrixResult`, `MatrixBuildResult`, `ScannabilityStatus`, `ScannabilityIssue`, `ScannabilityResult`, `QrPreset`, `ExportResolution`, `ClipboardCopyResult`, `HistoryItem`, `ThemePreference`
  - `src/hooks/use-theme.ts`: `useTheme(): { theme: ThemePreference; resolvedTheme: 'light' | 'dark'; setTheme: (next: ThemePreference) => void; toggleTheme: () => void }`

- [ ] **Step 1: Scaffold Vite React TS workspace and install dependencies**
  Initialize Vite (`react-ts`), install runtime packages (`qrcode`, `lucide-react`, `cmdk`, `sonner`, `clsx`, `tailwind-merge`, `@tailwindcss/vite`) and dev dependencies (`@types/qrcode`, `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`), configure Tailwind v4 `@theme` and `:root` / `.dark` design tokens in `src/index.css`, and install `shadcn/ui` primitives into `src/components/ui/`. Add inline pre-paint theme script in `index.html` reading `share-square:theme`.

- [ ] **Step 2: Create `src/lib/qr/types.ts`**
  Define all shared TypeScript types matching Sections 5.1–5.7 of the spec (`QrContentInput` union, `QrStyleConfig`, `QrMatrixResult`, `ScannabilityResult`, `HistoryItem`, etc.).

- [ ] **Step 3: Write the failing test for `useTheme`**
  Create `src/hooks/__tests__/use-theme.test.ts`:
  ```ts
  import { renderHook, act } from '@testing-library/react';
  import { describe, expect, it, beforeEach } from 'vitest';
  import { useTheme } from '../use-theme';

  describe('useTheme', () => {
    beforeEach(() => {
      localStorage.clear();
      document.documentElement.classList.remove('dark');
    });

    it('defaults to system and toggles between light and dark with localStorage persistence', () => {
      const { result } = renderHook(() => useTheme());
      expect(result.current.theme).toBe('system');
      act(() => result.current.setTheme('dark'));
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(localStorage.getItem('share-square:theme')).toBe('dark');
      act(() => result.current.toggleTheme());
      expect(result.current.resolvedTheme).toBe('light');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
  });
  ```

- [ ] **Step 4: Run test to verify it fails**
  Run: `pnpm test src/hooks/__tests__/use-theme.test.ts`
  Expected: FAIL with module/export not found for `../use-theme`.

- [ ] **Step 5: Implement `useTheme` in `src/hooks/use-theme.ts`**
  Signature: `export function useTheme(): { theme: ThemePreference; resolvedTheme: 'light' | 'dark'; setTheme: (next: ThemePreference) => void; toggleTheme: () => void }`
  Read/write `share-square:theme`, listen to `matchMedia('(prefers-color-scheme: dark)')` when `'system'`, and sync `.dark` class on `document.documentElement`.

- [ ] **Step 6: Run test and verify TypeScript passes**
  Run: `pnpm test src/hooks/__tests__/use-theme.test.ts && pnpm exec tsc --noEmit`
  Expected: PASS with 0 TS errors.

- [ ] **Step 7: Commit on `main`**
  ```bash
  git add package.json pnpm-lock.yaml vite.config.ts tsconfig.json vitest.config.ts index.html src/
  git commit -m "chore: scaffold vite react typescript tailwind v4 shadcn setup and qr types"
  ```

---

### Task 2: QR Payload Encoders & Validators

**Files:**
- Create: `src/lib/qr/payloads.ts`
- Test: `src/lib/qr/__tests__/payloads.test.ts`

**Interfaces:**
- Consumes: `QrContentInput`, `PayloadEncodeResult` from `src/lib/qr/types.ts`.
- Produces:
  - `export function encodeQrPayload(input: QrContentInput): PayloadEncodeResult`
  - `export function createDefaultDrafts(): Record<QrContentType, QrContentInput>`
  - `export function summarizeContentLabel(input: QrContentInput): string`

- [ ] **Step 1: Write failing tests covering all 6 payload types + Wi-Fi escaping (Review Focus #1)**
  In `src/lib/qr/__tests__/payloads.test.ts`:
  - `url`: trims spaces, prepends `https://` to `"codeboxstudios.dev"`, preserves explicit `http://` and `app://` schemes, rejects control characters `\x00` and empty input.
  - `text`: preserves multiline text verbatim, rejects empty string.
  - `wifi` (**Review Focus #1**): escapes `\ ; , " :` in `ssid` and `password` (`WIFI:T:WPA;S:My\\;Net\:1;P:p\,a\"ss;H:true;;`), omits `P:` when `encryption === 'nopass'`, rejects empty SSID or missing password on WPA/WEP.
  - `email`: builds `mailto:hi@example.com?subject=Hello%20World&body=Line%201`, omits empty subject/body, rejects invalid email string `"not-an-email"`.
  - `phone`: strips formatting on `'call'` (`tel:+15551234567`), formats `'sms'` (`SMSTO:+15551234567:Hi there`), rejects `< 3` digits.
  - `vcard`: emits RFC 2426 vCard 3.0 with `\r\n`, escapes `\ , ;` and newlines in fields, rejects when firstName, lastName, and organization are all blank.

- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm test src/lib/qr/__tests__/payloads.test.ts`
  Expected: FAIL with cannot find module `../payloads`.

- [ ] **Step 3: Implement `src/lib/qr/payloads.ts`**
  Implement `encodeQrPayload`, `createDefaultDrafts` (initializing `url` with `"https://example.com"` and empty valid-shaped defaults for the other 5 modes), and `summarizeContentLabel` (concise human label for History items, capped cleanly).

- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm test src/lib/qr/__tests__/payloads.test.ts`
  Expected: PASS (all payload encoder specs green).

- [ ] **Step 5: Commit on `main`**
  ```bash
  git add src/lib/qr/payloads.ts src/lib/qr/__tests__/payloads.test.ts
  git commit -m "feat(qr): implement 6 payload encoders and validators"
  ```

---

### Task 3: ISO-18004 Matrix Engine & Logo Clear-Zone Calculator

**Files:**
- Create: `src/lib/qr/matrix.ts`
- Test: `src/lib/qr/__tests__/matrix.test.ts`

**Interfaces:**
- Consumes: `qrcode`, `ErrorCorrectionLevel`, `QrLogoConfig`, `QrMatrixResult`, `MatrixBuildResult` from `src/lib/qr/types.ts`.
- Produces:
  - `export const EC_MAX_BYTES: Record<ErrorCorrectionLevel, number>` (`{ L: 2953, M: 2331, Q: 1663, H: 1273 }`)
  - `export function buildQrMatrix(payload: string, ecLevel: ErrorCorrectionLevel, logo: QrLogoConfig | null): MatrixBuildResult`
  - `export function isFinderPatternCell(row: number, col: number, size: number): boolean`
  - `export function computeLogoClearBounds(size: number, scale: number): { start: number; end: number; clearModules: number }`

- [ ] **Step 1: Write failing tests for matrix generation, logo EC lock, clear zone symmetry, and byte overflow (Review Focus #2)**
  In `src/lib/qr/__tests__/matrix.test.ts`:
  - Generates valid odd-sized `QrMatrixResult` for `"https://example.com"` with `effectiveEc === 'M'` when `logo === null`.
  - Forces `effectiveEc === 'H'` when `logo` is present even if requested `ecLevel === 'L'`.
  - `computeLogoClearBounds` clamps `scale` to `[0.15, 0.30]`, produces an odd `clearModules` count symmetric around `(size - 1) / 2`, and `buildQrMatrix` never marks any finder pattern cell as `isLogoClearZone`.
  - **Review Focus #2**: Passing a `1,400`-byte UTF-8 string succeeds with `logo === null` and `ecLevel === 'M'`, then returns `{ ok: false, code: 'PAYLOAD_TOO_LONG', effectiveEc: 'H', maxBytes: 1273, byteLength: 1400 }` when `logo !== null`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm test src/lib/qr/__tests__/matrix.test.ts`
  Expected: FAIL with cannot find module `../matrix`.

- [ ] **Step 3: Implement `src/lib/qr/matrix.ts`**
  Wrap `QRCode.create(payload, { errorCorrectionLevel: effectiveEc })`, calculate UTF-8 byte length via `TextEncoder`, catch `QRCode.create` capacity errors cleanly, and build boolean/cell grid metadata (`modules`, `isFinder`, `isLogoClearZone`).

- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm test src/lib/qr/__tests__/matrix.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit on `main`**
  ```bash
  git add src/lib/qr/matrix.ts src/lib/qr/__tests__/matrix.test.ts
  git commit -m "feat(qr): add iso-18004 matrix engine with logo clear zone and capacity guard"
  ```

---

### Task 4: Scannability / WCAG Contrast Analyzer & Curated Presets

**Files:**
- Create: `src/lib/qr/scannability.ts`
- Create: `src/lib/qr/presets.ts`
- Test: `src/lib/qr/__tests__/scannability.test.ts`

**Interfaces:**
- Consumes: `QrStyleConfig`, `QrMatrixResult`, `ScannabilityResult`, `QrPreset`, `FrameStyle` from `src/lib/qr/types.ts`.
- Produces:
  - `export function getContrastRatio(hexA: string, hexB: string): number`
  - `export function pickReadableTextColor(bgHex: string): '#FFFFFF' | '#09090B'`
  - `export function analyzeScannability(params: { style: QrStyleConfig; version: number; effectiveEc: ErrorCorrectionLevel; payloadError?: string }): ScannabilityResult`
  - `export const QR_PRESETS: readonly QrPreset[]` (the 6 curated presets)
  - `export function applyPresetToStyle(current: QrStyleConfig, preset: QrPreset): QrStyleConfig`

- [ ] **Step 1: Write failing tests for WCAG math, worst-stop gradient checks (Review Focus #5), and preset preservation**
  In `src/lib/qr/__tests__/scannability.test.ts`:
  - `getContrastRatio('#000000', '#FFFFFF')` is `21`; `pickReadableTextColor('#0F172A')` is `'#FFFFFF'`; `pickReadableTextColor('#FFFBEB')` is `'#09090B'`.
  - **Review Focus #5**: When `fgGradientEnabled: true`, `fgColor: '#09090B'`, `fgColorEnd: '#E4E4E7'`, `bgColor: '#FFFFFF'`, `analyzeScannability` returns `status: 'error'` and `contrastRatio < 3.0` (reflecting the worst stop, not `#09090B`).
  - Returns `'warning'` on inverted polarity (`#F8FAFC` on `#0F172A`), `transparentBg: true`, `quietZone: 2` or `3`, or `logo !== null && version >= 15`.
  - Returns `'error'` when `quietZone < 2`, `contrastRatio < 3.0`, or `payloadError` is present.
  - `applyPresetToStyle` preserves uploaded `logo` and user-customized `frame.text`, while updating default preset captions when unedited.

- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm test src/lib/qr/__tests__/scannability.test.ts`
  Expected: FAIL with missing modules `../scannability` / `../presets`.

- [ ] **Step 3: Implement `src/lib/qr/scannability.ts` and `src/lib/qr/presets.ts`**
  Implement WCAG 2.1 sRGB linearization + contrast calculation, issue emission, the 6 presets from Spec Section 5.5, and `applyPresetToStyle`.

- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm test src/lib/qr/__tests__/scannability.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit on `main`**
  ```bash
  git add src/lib/qr/scannability.ts src/lib/qr/presets.ts src/lib/qr/__tests__/scannability.test.ts
  git commit -m "feat(qr): add wcag scannability analyzer and curated presets"
  ```

---

### Task 5: Unified Deterministic SVG Renderer

**Files:**
- Create: `src/lib/qr/render-svg.ts`
- Test: `src/lib/qr/__tests__/render-svg.test.ts`

**Interfaces:**
- Consumes: `QrMatrixResult`, `QrStyleConfig` from `src/lib/qr/types.ts`; `pickReadableTextColor` from `src/lib/qr/scannability.ts`.
- Produces:
  - `export function escapeXml(value: string): string`
  - `export function isValidLogoDataUrl(dataUrl: string): boolean`
  - `export function parseSvgViewBox(svgString: string): { width: number; height: number } | null`
  - `export function renderQrSvg(matrix: QrMatrixResult, style: QrStyleConfig): string`

- [ ] **Step 1: Write failing tests covering shapes, gradients, frames, XML escaping (Review Focus #3), and logo data URL rejection (Review Focus #4)**
  In `src/lib/qr/__tests__/render-svg.test.ts`:
  - Renders valid `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 W H">` for all 4 `DotStyle` values and all 3 `EyeStyle` values.
  - Emits `<linearGradient id="ss-fg-grad" gradientUnits="userSpaceOnUse"` when `fgGradientEnabled: true`.
  - Omits background `<rect>` behind QR modules when `transparentBg: true`, while still filling `bottom-bar`, `bottom-pill`, and `card-frame` footer band with `style.frameColor`.
  - **Review Focus #3**: Escapes `<script> & "quote" 'x'` safely inside frame captions (no unescaped `<script>` node), caps/scales 32-char captions cleanly, and leaves caption `<text>` omitted when `frame.text` is whitespace while keeping frame chrome.
  - **Review Focus #4**: Rejects `javascript:alert(1)` or `https://evil.com/x.png` in `logo.dataUrl` so no `<image>` is emitted; accepts valid `data:image/png;base64,...` and emits protective backing plate + `<clipPath id="ss-logo-clip">`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm test src/lib/qr/__tests__/render-svg.test.ts`
  Expected: FAIL with missing module `../render-svg`.

- [ ] **Step 3: Implement `src/lib/qr/render-svg.ts`**
  Implement exact SVG module geometry (`10` units/module, `0.06` square overlap, rounded/dots/diamond shapes, vector finder rings/cores, gradient angle coordinate mapping, frame bounding boxes, auto-scaled XML-escaped caption text, validated logo overlay).

- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm test src/lib/qr/__tests__/render-svg.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit on `main`**
  ```bash
  git add src/lib/qr/render-svg.ts src/lib/qr/__tests__/render-svg.test.ts
  git commit -m "feat(qr): build unified deterministic svg renderer"
  ```

---

### Task 6: Export Pipeline & Local History Storage

**Files:**
- Create: `src/lib/qr/export.ts`
- Create: `src/lib/qr/storage.ts`
- Test: `src/lib/qr/__tests__/export.test.ts`
- Test: `src/lib/qr/__tests__/storage.test.ts`

**Interfaces:**
- Consumes: `QrContentType`, `ExportResolution`, `ClipboardCopyResult`, `HistoryItem`, `QrContentInput`, `QrStyleConfig` from `src/lib/qr/types.ts`; `parseSvgViewBox` from `src/lib/qr/render-svg.ts`.
- Produces:
  - `export function buildExportFilename(type: QrContentType, ext: 'svg' | 'png', now?: Date): string`
  - `export function downloadSvg(svgString: string, filename: string): void`
  - `export function svgToPngBlob(svgString: string, targetWidth: ExportResolution): Promise<Blob>`
  - `export function downloadPng(svgString: string, targetWidth: ExportResolution, filename: string): Promise<void>`
  - `export function copyPngToClipboard(svgString: string, targetWidth?: ExportResolution): Promise<ClipboardCopyResult>`
  - `export function loadHistory(): HistoryItem[]`
  - `export function saveHistoryItem(item: Omit<HistoryItem, 'id' | 'createdAt'>): HistoryItem[]`
  - `export function deleteHistoryItem(id: string): HistoryItem[]`
  - `export function clearHistory(): HistoryItem[]`

- [ ] **Step 1: Write failing tests for export filename, aspect-preserving PNG rasterization (Review Focus #3), clipboard error mapping, and quota-safe storage (Review Focus #4)**
  In `src/lib/qr/__tests__/export.test.ts`:
  - `buildExportFilename('wifi', 'png', new Date(2026, 11, 6, 6, 30, 5))` returns `'share-square-wifi-20261206-063005.png'`.
  - **Review Focus #3**: Mocking `Image` + `HTMLCanvasElement.getContext('2d')` + `toBlob` with a non-square framed SVG (`viewBox="0 0 330 389"`), `svgToPngBlob(svg, 1024)` sizes the canvas to `width: 1024, height: Math.round(1024 * (389 / 330))` (`1207`), never square `1024×1024`.
  - `copyPngToClipboard` returns `{ ok: false, reason: 'unsupported' }` when `navigator.clipboard?.write` or `ClipboardItem` is missing, and `{ ok: false, reason: 'denied' }` on `NotAllowedError`.
  In `src/lib/qr/__tests__/storage.test.ts`:
  - Discards corrupted JSON or malformed items without throwing.
  - Enforces 12-item max, deduplicates consecutive identical entries.
  - **Review Focus #4**: Strips `logo` and sets `logoOmitted: true` when `dataUrl.length > 150_000`; when `localStorage.setItem` throws `QuotaExceededError` on first write, prunes oldest entries and succeeds on retry.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `pnpm test src/lib/qr/__tests__/export.test.ts src/lib/qr/__tests__/storage.test.ts`
  Expected: FAIL with missing modules `../export` and `../storage`.

- [ ] **Step 3: Implement `src/lib/qr/export.ts` and `src/lib/qr/storage.ts`**
  Implement blob download helpers, `viewBox` aspect-ratio PNG canvas export, clipboard result handling, and validated quota-safe `localStorage` CRUD.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `pnpm test src/lib/qr/__tests__/export.test.ts src/lib/qr/__tests__/storage.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit on `main`**
  ```bash
  git add src/lib/qr/export.ts src/lib/qr/storage.ts src/lib/qr/__tests__/export.test.ts src/lib/qr/__tests__/storage.test.ts
  git commit -m "feat(qr): add png svg clipboard export pipeline and local history storage"
  ```

---

### Task 7: Studio UI Components & State Hook

**Files:**
- Create: `src/hooks/use-qr-studio.ts`
- Create: `src/components/searchable-select.tsx`
- Create: `src/components/header.tsx`
- Create: `src/components/content-forms.tsx`
- Create: `src/components/style-panel.tsx`
- Create: `src/components/preview-dock.tsx`
- Create: `src/components/history-dialog.tsx`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`

**Interfaces:**
- Consumes: all exports from `src/lib/qr/{types,payloads,matrix,scannability,presets,render-svg,export,storage}.ts`, `useTheme`, and `src/components/ui/*`.
- Produces:
  - `src/hooks/use-qr-studio.ts`: `useQrStudio()` managing `activeType`, `draftsByType`, `style`, `activePresetId`, `lastValidSvg`, `encodedPayload`, `matrixResult`, `scannability`, `history`, `resetWithUndo`, `recordExportHistory`, `loadFromHistory`.
  - `src/components/searchable-select.tsx`: `<SearchableSelect<T> value options onValueChange placeholder searchPlaceholder ariaLabel />` built with `Popover` + `Command` (`cmdk`).

- [ ] **Step 1: Implement `src/hooks/use-qr-studio.ts` and `src/components/searchable-select.tsx`**
  Ensure per-tab drafts persist across tab changes, `applyPresetToStyle` preserves uploaded logos and custom captions, invalid/overflow payloads preserve `lastValidSvg` for dimmed display while clearing `currentSvg`, and `resetStudio()` returns an undo restoration callback for `sonner` toast.

- [ ] **Step 2: Implement `src/components/header.tsx` and `src/components/history-dialog.tsx`**
  - Header (`56px` sticky): geometric SVG Share Square logo, `History` button with count badge, `Reset` button (with `Tooltip`), `Theme` toggle button (with `Tooltip`).
  - History Dialog: floating `Dialog` displaying saved items with keyboard focusable load triggers (`Enter`/`Space`), omitted-logo indicator pill (`logoOmitted`), per-item delete (`Tooltip`), and `Clear All`.

- [ ] **Step 3: Implement `src/components/content-forms.tsx` and `src/components/style-panel.tsx`**
  - Content Forms: desktop 6-tab bar + mobile `SearchableSelect` picker; dynamic accessible inputs for `url`, `text`, `wifi` (with show/hide password toggle), `email`, `phone` (`call` / `sms` toggle), `vcard`; fixed-height validation message slots to prevent layout shift.
  - Style Panel: 6 clickable keyboard-accessible preset cards + 5 tabs (`Style`, `Colors`, `Logo`, `Frame`, `Advanced`).
    - Enforce `<= 2 MB` file limit and `PNG/JPG/SVG/WebP` validation on logo file picker (`FileReader`).
    - Lock EC level selector to `H` with explanatory badge when `logo !== null`.
    - Use `SearchableSelect` for gradient angle (`0°`, `45°`, `90°`, `135°`).

- [ ] **Step 4: Implement `src/components/preview-dock.tsx`, `src/App.tsx`, and `src/main.tsx`**
  - Preview Dock: sticky on desktop (`lg:sticky lg:top-20`), rendered first on mobile (`order-first lg:order-last`), showing Scannability Pill + collapsible details, QR stage (checkerboard backdrop on `transparentBg`, dimmed `lastValidSvg` + inline error banner on invalid/overflow input), monospace payload readout with Copy Payload `Tooltip` button, Export Bar (`Download PNG` + `SearchableSelect` resolution `512`–`4096`, `Download SVG`, `Copy Image`), and local-privacy footer.
  - Wire `<TooltipProvider>` and `<Toaster />` (`sonner`) cleanly in `App.tsx`.

- [ ] **Step 5: Run typecheck and production build check**
  Run: `pnpm exec tsc --noEmit && pnpm build`
  Expected: Clean TypeScript compilation and Vite production bundle build.

- [ ] **Step 6: Commit on `main`**
  ```bash
  git add src/hooks/use-qr-studio.ts src/components/ src/App.tsx src/main.tsx
  git commit -m "feat(ui): implement share square studio layout forms styling dock and history dialog"
  ```

---

### Task 8: Integration Tests, Accessibility Audit & Real Browser Verification

**Files:**
- Create: `src/__tests__/App.test.tsx`

**Interfaces:**
- Consumes: `App` (`src/App.tsx`) and full Vitest test suite.
- Produces: End-to-end UI flow tests + verified production build and live browser check across light, dark, and mobile viewports.

- [ ] **Step 1: Write integration tests in `src/__tests__/App.test.tsx`**
  Assert:
  1. Initial load renders live `<svg>` for `"https://example.com"` with `Share Square` preset active and scan-ready badge.
  2. Switching to `Wi-Fi`, entering SSID `"Cafe;Guest"` and WPA password `"secret"`, updates the monospace readout to `WIFI:T:WPA;S:Cafe\;Guest;P:secret;H:false;;`, and switching back to `URL` then `Wi-Fi` preserves the entered fields.
  3. Enabling transparent background shows checkerboard backdrop and updates scannability status to `'warning'`.
  4. Selecting low-contrast foreground (`#E5E7EB` on `#FFFFFF`) surfaces `Won't scan` error badge while keeping exports available; clearing required input disables export buttons cleanly.
  5. Clicking `Download SVG` adds an entry to `History` dialog; clicking `Reset` + toast `Undo` restores prior state.
  6. Zero plain `<select>` elements and zero native `title` attributes on buttons anywhere in rendered DOM.

- [ ] **Step 2: Run full Vitest suite and production build**
  Run: `pnpm test && pnpm exec tsc --noEmit && pnpm build`
  Expected: All unit and integration tests PASS, zero TS errors, `dist/` builds cleanly.

- [ ] **Step 3: Real browser verification (`vite preview`)**
  Launch `pnpm preview --port 4173`, inspect in browser across desktop (`1280×800`) and mobile (`390×844`) viewports in both light and dark modes:
  - Verify zero console errors and zero network requests after load.
  - Verify live SVG rendering, caption framing, PNG/SVG downloads, theme persistence across reload, and History modal behavior.

- [ ] **Step 4: Commit on `main`**
  ```bash
  git add src/__tests__/App.test.tsx
  git commit -m "test: add end-to-end studio integration tests and verify production build"
  ```
