import { describe, expect, it } from 'vitest';
import {
  createDefaultDrafts,
  encodeQrPayload,
  summarizeContentLabel,
} from '../payloads';

describe('encodeQrPayload', () => {
  it('normalizes urls, preserves explicit schemes, and rejects invalid/control chars', () => {
    expect(encodeQrPayload({ type: 'url', url: '  codeboxstudios.dev  ' })).toEqual({
      ok: true,
      payload: 'https://codeboxstudios.dev',
    });
    expect(encodeQrPayload({ type: 'url', url: 'http://localhost:3000' })).toEqual({
      ok: true,
      payload: 'http://localhost:3000',
    });
    expect(encodeQrPayload({ type: 'url', url: 'app://open/item' })).toEqual({
      ok: true,
      payload: 'app://open/item',
    });

    const emptyRes = encodeQrPayload({ type: 'url', url: '   ' });
    expect(emptyRes.ok).toBe(false);

    const ctrlRes = encodeQrPayload({
      type: 'url',
      url: 'https://example.com/\x00bad',
    });
    expect(ctrlRes.ok).toBe(false);
  });

  it('preserves multiline plain text and rejects empty text', () => {
    expect(encodeQrPayload({ type: 'text', text: 'Line 1\nLine 2' })).toEqual({
      ok: true,
      payload: 'Line 1\nLine 2',
    });
    expect(encodeQrPayload({ type: 'text', text: '' }).ok).toBe(false);
  });

  it('escapes wifi special characters (Review Focus #1) and handles nopass/validation', () => {
    const escaped = encodeQrPayload({
      type: 'wifi',
      ssid: 'My\\;Net:1',
      password: 'p,a"ss',
      encryption: 'WPA',
      hidden: true,
    });
    expect(escaped).toEqual({
      ok: true,
      payload: 'WIFI:T:WPA;S:My\\\\\\;Net\\:1;P:p\\,a\\"ss;H:true;;',
    });

    const apostropheSsid = encodeQrPayload({
      type: 'wifi',
      ssid: "Jess's Wi-Fi",
      password: 'pw',
      encryption: 'WPA',
      hidden: false,
    });
    expect(apostropheSsid).toEqual({
      ok: true,
      payload: "WIFI:T:WPA;S:Jess's Wi-Fi;P:pw;H:false;;",
    });

    const openNet = encodeQrPayload({
      type: 'wifi',
      ssid: 'CafeGuest',
      password: 'ignored',
      encryption: 'nopass',
      hidden: false,
    });
    expect(openNet).toEqual({
      ok: true,
      payload: 'WIFI:T:nopass;S:CafeGuest;H:false;;',
    });

    expect(
      encodeQrPayload({
        type: 'wifi',
        ssid: '',
        password: 'pw',
        encryption: 'WPA',
        hidden: false,
      }).ok,
    ).toBe(false);

    expect(
      encodeQrPayload({
        type: 'wifi',
        ssid: 'Office',
        password: '',
        encryption: 'WEP',
        hidden: false,
      }).ok,
    ).toBe(false);
  });

  it('encodes mailto with optional query params and rejects invalid email', () => {
    expect(
      encodeQrPayload({
        type: 'email',
        to: '  hi@example.com  ',
        subject: 'Hello World',
        body: 'Line 1',
      }),
    ).toEqual({
      ok: true,
      payload: 'mailto:hi@example.com?subject=Hello%20World&body=Line%201',
    });

    expect(
      encodeQrPayload({
        type: 'email',
        to: 'hi@example.com',
        subject: '   ',
        body: '',
      }),
    ).toEqual({
      ok: true,
      payload: 'mailto:hi@example.com',
    });

    expect(
      encodeQrPayload({
        type: 'email',
        to: 'not-an-email',
        subject: '',
        body: '',
      }).ok,
    ).toBe(false);
  });

  it('formats tel and SMSTO numbers while validating digit length', () => {
    expect(
      encodeQrPayload({
        type: 'phone',
        mode: 'call',
        phone: ' +1 (555) 123-4567 ',
        message: '',
      }),
    ).toEqual({
      ok: true,
      payload: 'tel:+15551234567',
    });

    expect(
      encodeQrPayload({
        type: 'phone',
        mode: 'sms',
        phone: '+1 555 123-4567',
        message: 'Hi there',
      }),
    ).toEqual({
      ok: true,
      payload: 'SMSTO:+15551234567:Hi there',
    });

    expect(
      encodeQrPayload({
        type: 'phone',
        mode: 'call',
        phone: '12',
        message: '',
      }).ok,
    ).toBe(false);
  });

  it('serializes RFC 2426 vCard 3.0 with CRLF and field escaping', () => {
    const res = encodeQrPayload({
      type: 'vcard',
      firstName: 'Alex',
      lastName: 'Rivera;Jr',
      organization: 'Code, Box\\Co',
      title: 'Lead',
      phone: '+1 555 123-4567',
      email: 'alex@example.com',
      website: 'https://example.com',
      note: 'Line 1\nLine 2',
    });
    expect(res).toEqual({
      ok: true,
      payload: [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:Rivera\\;Jr;Alex;;;',
        'FN:Alex Rivera\\;Jr',
        'ORG:Code\\, Box\\\\Co',
        'TITLE:Lead',
        'TEL;TYPE=CELL:+15551234567',
        'EMAIL;TYPE=INTERNET:alex@example.com',
        'URL:https://example.com',
        'NOTE:Line 1\\nLine 2',
        'END:VCARD',
      ].join('\r\n'),
    });

    expect(
      encodeQrPayload({
        type: 'vcard',
        firstName: '',
        lastName: '  ',
        organization: '',
        title: '',
        phone: '',
        email: '',
        website: '',
        note: '',
      }).ok,
    ).toBe(false);
  });

  it('provides clean default drafts and history summary labels', () => {
    const drafts = createDefaultDrafts();
    expect(drafts.url).toEqual({ type: 'url', url: 'https://example.com' });
    expect(summarizeContentLabel(drafts.url)).toBe('https://example.com');
    expect(
      summarizeContentLabel({
        type: 'wifi',
        ssid: 'StudioGuest',
        password: 'pw',
        encryption: 'WPA',
        hidden: false,
      }),
    ).toBe('StudioGuest (WPA)');
  });
});
