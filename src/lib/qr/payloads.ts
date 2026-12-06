import type {
  PayloadEncodeResult,
  QrContentInput,
  QrContentType,
} from './types';

const CONTROL_CHAR_PATTERN = /[\x00-\x1F\x7F]/;
const EXPLICIT_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fail(
  field: string,
  message: string,
): Extract<PayloadEncodeResult, { ok: false }> {
  return {
    ok: false,
    fieldErrors: { [field]: message },
    message,
  };
}

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,"':])/g, '\\$1');
}

function escapeVcardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function sanitizePhoneNumber(raw: string): {
  normalized: string;
  digitCount: number;
} {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const stripped = trimmed.replace(/[\s().-]/g, '');
  const digits = stripped.replace(/[^\d]/g, '');
  const normalized = hasPlus ? `+${digits}` : digits;
  return { normalized, digitCount: digits.length };
}

function encodeUrl(rawUrl: string): PayloadEncodeResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return fail('url', 'Enter a URL or domain to generate a QR code.');
  }
  if (CONTROL_CHAR_PATTERN.test(trimmed)) {
    return fail('url', 'URL cannot contain control characters.');
  }
  if (EXPLICIT_SCHEME_PATTERN.test(trimmed)) {
    return { ok: true, payload: trimmed };
  }
  if (trimmed.includes('.') && !/\s/.test(trimmed)) {
    return { ok: true, payload: `https://${trimmed}` };
  }
  return fail('url', 'Enter a valid URL (for example https://example.com).');
}

function encodeText(text: string): PayloadEncodeResult {
  if (text.length === 0 || text.trim().length === 0) {
    return fail('text', 'Enter text to encode into the QR code.');
  }
  return { ok: true, payload: text };
}

function encodeWifi(
  input: Extract<QrContentInput, { type: 'wifi' }>,
): PayloadEncodeResult {
  if (!input.ssid.trim()) {
    return fail('ssid', 'Network name (SSID) is required.');
  }
  if (input.encryption !== 'nopass' && input.password.length === 0) {
    return fail(
      'password',
      'Password is required for WPA/WEP encrypted networks.',
    );
  }
  const passwordSegment =
    input.encryption === 'nopass'
      ? ''
      : `P:${escapeWifiField(input.password)};`;
  return {
    ok: true,
    payload: `WIFI:T:${input.encryption};S:${escapeWifiField(input.ssid)};${passwordSegment}H:${input.hidden ? 'true' : 'false'};;`,
  };
}

function encodeEmail(
  input: Extract<QrContentInput, { type: 'email' }>,
): PayloadEncodeResult {
  const to = input.to.trim();
  if (!EMAIL_PATTERN.test(to)) {
    return fail('to', 'Enter a valid recipient email address.');
  }
  const params: string[] = [];
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (subject) {
    params.push(`subject=${encodeURIComponent(subject)}`);
  }
  if (body) {
    params.push(`body=${encodeURIComponent(body)}`);
  }
  const query = params.length > 0 ? `?${params.join('&')}` : '';
  return { ok: true, payload: `mailto:${to}${query}` };
}

function encodePhone(
  input: Extract<QrContentInput, { type: 'phone' }>,
): PayloadEncodeResult {
  const { normalized, digitCount } = sanitizePhoneNumber(input.phone);
  if (digitCount < 3) {
    return fail('phone', 'Enter a phone number with at least 3 digits.');
  }
  if (input.mode === 'sms') {
    return { ok: true, payload: `SMSTO:${normalized}:${input.message}` };
  }
  return { ok: true, payload: `tel:${normalized}` };
}

function encodeVcard(
  input: Extract<QrContentInput, { type: 'vcard' }>,
): PayloadEncodeResult {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const organization = input.organization.trim();

  if (!firstName && !lastName && !organization) {
    return fail(
      'firstName',
      'Enter at least a first name, last name, or organization.',
    );
  }

  const fullName =
    [firstName, lastName].filter(Boolean).join(' ') || organization;
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVcardValue(lastName)};${escapeVcardValue(firstName)};;;`,
    `FN:${escapeVcardValue(fullName)}`,
  ];

  if (organization) {
    lines.push(`ORG:${escapeVcardValue(organization)}`);
  }
  if (input.title.trim()) {
    lines.push(`TITLE:${escapeVcardValue(input.title.trim())}`);
  }
  if (input.phone.trim()) {
    const { normalized, digitCount } = sanitizePhoneNumber(input.phone);
    lines.push(
      `TEL;TYPE=CELL:${digitCount > 0 ? normalized : input.phone.trim()}`,
    );
  }
  if (input.email.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${input.email.trim()}`);
  }
  if (input.website.trim()) {
    lines.push(`URL:${input.website.trim()}`);
  }
  if (input.note.trim()) {
    lines.push(`NOTE:${escapeVcardValue(input.note.trim())}`);
  }
  lines.push('END:VCARD');

  return { ok: true, payload: lines.join('\r\n') };
}

/**
 * Validates and serializes a structured Share Square content form into a
 * standards-compliant QR payload string.
 */
export function encodeQrPayload(input: QrContentInput): PayloadEncodeResult {
  switch (input.type) {
    case 'url':
      return encodeUrl(input.url);
    case 'text':
      return encodeText(input.text);
    case 'wifi':
      return encodeWifi(input);
    case 'email':
      return encodeEmail(input);
    case 'phone':
      return encodePhone(input);
    case 'vcard':
      return encodeVcard(input);
  }
}

/**
 * Creates fresh per-tab default drafts, starting URL on https://example.com
 * so first paint renders a scannable QR code immediately.
 */
export function createDefaultDrafts(): Record<QrContentType, QrContentInput> {
  return {
    url: { type: 'url', url: 'https://example.com' },
    text: { type: 'text', text: '' },
    wifi: {
      type: 'wifi',
      ssid: '',
      password: '',
      encryption: 'WPA',
      hidden: false,
    },
    email: { type: 'email', to: '', subject: '', body: '' },
    phone: { type: 'phone', mode: 'call', phone: '', message: '' },
    vcard: {
      type: 'vcard',
      firstName: '',
      lastName: '',
      organization: '',
      title: '',
      phone: '',
      email: '',
      website: '',
      note: '',
    },
  };
}

function truncateLabel(value: string, maxLen = 42): string {
  const clean = value.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

/**
 * Returns a concise human-readable label for local history lists.
 */
export function summarizeContentLabel(input: QrContentInput): string {
  switch (input.type) {
    case 'url':
      return truncateLabel(input.url || 'URL');
    case 'text':
      return truncateLabel(input.text || 'Plain Text');
    case 'wifi':
      return truncateLabel(
        input.ssid ? `${input.ssid} (${input.encryption})` : 'Wi-Fi',
      );
    case 'email':
      return truncateLabel(input.to || 'Email');
    case 'phone':
      return truncateLabel(
        input.phone
          ? `${input.mode === 'sms' ? 'SMS' : 'Call'} ${input.phone}`
          : 'Phone',
      );
    case 'vcard': {
      const name = [input.firstName, input.lastName]
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ');
      return truncateLabel(name || input.organization || 'Contact');
    }
  }
}
