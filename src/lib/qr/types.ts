export type QrContentType = 'url' | 'text' | 'wifi' | 'email' | 'phone' | 'vcard';

export type WifiEncryption = 'WPA' | 'WEP' | 'nopass';
export type PhoneMode = 'call' | 'sms';

export type QrContentInput =
  | { type: 'url'; url: string }
  | { type: 'text'; text: string }
  | {
      type: 'wifi';
      ssid: string;
      password: string;
      encryption: WifiEncryption;
      hidden: boolean;
    }
  | { type: 'email'; to: string; subject: string; body: string }
  | { type: 'phone'; mode: PhoneMode; phone: string; message: string }
  | {
      type: 'vcard';
      firstName: string;
      lastName: string;
      organization: string;
      title: string;
      phone: string;
      email: string;
      website: string;
      note: string;
    };

export type PayloadEncodeResult =
  | { ok: true; payload: string }
  | { ok: false; fieldErrors: Record<string, string>; message: string };

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type DotStyle = 'square' | 'rounded' | 'dots' | 'diamond';
export type EyeStyle = 'square' | 'rounded' | 'circle';
export type FrameStyle = 'none' | 'bottom-pill' | 'bottom-bar' | 'card-frame';
export type GradientAngle = 0 | 45 | 90 | 135;

export interface QrLogoConfig {
  dataUrl: string;
  scale: number; // 0.15 to 0.30, default 0.22
  showBadge: boolean;
}

export interface QrFrameConfig {
  type: FrameStyle;
  text: string;
  color: string;
}

export interface QrStyleConfig {
  fgColor: string;
  fgGradientEnabled: boolean;
  fgColorEnd: string;
  fgGradientAngle: GradientAngle;
  bgColor: string;
  transparentBg: boolean;
  dotStyle: DotStyle;
  eyeStyle: EyeStyle;
  quietZone: number; // 2 to 8, default 4
  ecLevel: ErrorCorrectionLevel;
  logo: QrLogoConfig | null;
  frame: QrFrameConfig;
}

export interface QrMatrixResult {
  ok: true;
  size: number;
  version: number;
  effectiveEc: ErrorCorrectionLevel;
  byteLength: number;
  modules: boolean[][];
  isFinder: boolean[][];
  isLogoClearZone: boolean[][];
  clearZoneBounds: { start: number; end: number; clearModules: number } | null;
}

export type MatrixBuildResult =
  | QrMatrixResult
  | {
      ok: false;
      code: 'PAYLOAD_TOO_LONG' | 'MATRIX_ERROR';
      byteLength: number;
      maxBytes: number;
      effectiveEc: ErrorCorrectionLevel;
      message: string;
    };

export type ScannabilityStatus = 'good' | 'warning' | 'error';

export interface ScannabilityIssue {
  code: string;
  severity: 'warning' | 'error';
  message: string;
}

export interface ScannabilityResult {
  status: ScannabilityStatus;
  contrastRatio: number;
  invertedPolarity: boolean;
  effectiveEc: ErrorCorrectionLevel;
  issues: ScannabilityIssue[];
}

export interface QrPreset {
  id: string;
  name: string;
  subtitle: string;
  style: Omit<QrStyleConfig, 'logo' | 'ecLevel'>;
}

export type ExportResolution = 512 | 1024 | 2048 | 4096;

export type ClipboardCopyResult =
  | { ok: true }
  | { ok: false; reason: 'unsupported' | 'denied' | 'error' };

export interface HistoryItem {
  id: string;
  createdAt: string;
  label: string;
  content: QrContentInput;
  style: QrStyleConfig;
  logoOmitted?: boolean;
}

export type ThemePreference = 'light' | 'dark' | 'system';
