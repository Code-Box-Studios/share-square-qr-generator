import { useState } from 'react';
import {
  Contact,
  Eye,
  EyeOff,
  Globe,
  Mail,
  MessageSquareText,
  Phone,
  Wifi,
} from 'lucide-react';
import {
  SearchableSelect,
  type SearchableSelectOption,
} from '@/components/searchable-select';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type {
  PayloadEncodeResult,
  QrContentInput,
  QrContentType,
  WifiEncryption,
} from '@/lib/qr/types';

const TYPE_OPTIONS: readonly SearchableSelectOption<QrContentType>[] = [
  { value: 'url', label: 'URL', keywords: 'website link https' },
  { value: 'text', label: 'Text', keywords: 'plain note' },
  { value: 'wifi', label: 'Wi-Fi', keywords: 'network ssid password' },
  { value: 'email', label: 'Email', keywords: 'mailto message' },
  { value: 'phone', label: 'Phone / SMS', keywords: 'call tel text' },
  { value: 'vcard', label: 'Contact (vCard)', keywords: 'person business card' },
];

const WIFI_ENCRYPTIONS: readonly WifiEncryption[] = ['WPA', 'WEP', 'nopass'];

interface ContentFormsProps {
  activeType: QrContentType;
  content: QrContentInput;
  encodedPayload: PayloadEncodeResult;
  onTypeChange: (type: QrContentType) => void;
  onUpdateContent: <T extends QrContentInput>(updater: (prev: T) => T) => void;
}

export function ContentForms({
  activeType,
  content,
  encodedPayload,
  onTypeChange,
  onUpdateContent,
}: ContentFormsProps) {
  const [showWifiPassword, setShowWifiPassword] = useState(false);

  const errorMessage = !encodedPayload.ok ? encodedPayload.message : null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b pb-3.5">
        <CardTitle className="text-sm font-bold">1. QR Content</CardTitle>
        <div className="md:hidden">
          <SearchableSelect
            value={activeType}
            options={TYPE_OPTIONS}
            onValueChange={onTypeChange}
            ariaLabel="Choose QR content type"
            searchPlaceholder="Filter content type…"
            align="end"
          />
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <Tabs
          value={activeType}
          onValueChange={(val) => onTypeChange(val as QrContentType)}
          className="hidden md:block"
        >
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="url" className="gap-1 text-xs">
              <Globe className="size-3.5" />
              URL
            </TabsTrigger>
            <TabsTrigger value="text" className="gap-1 text-xs">
              <MessageSquareText className="size-3.5" />
              Text
            </TabsTrigger>
            <TabsTrigger value="wifi" className="gap-1 text-xs">
              <Wifi className="size-3.5" />
              Wi-Fi
            </TabsTrigger>
            <TabsTrigger value="email" className="gap-1 text-xs">
              <Mail className="size-3.5" />
              Email
            </TabsTrigger>
            <TabsTrigger value="phone" className="gap-1 text-xs">
              <Phone className="size-3.5" />
              Phone
            </TabsTrigger>
            <TabsTrigger value="vcard" className="gap-1 text-xs">
              <Contact className="size-3.5" />
              Contact
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {content.type === 'url' && (
          <div className="space-y-1.5">
            <Label htmlFor="qr-url">Website URL or domain</Label>
            <Input
              id="qr-url"
              type="url"
              value={content.url}
              placeholder="https://example.com"
              onChange={(e) =>
                onUpdateContent<Extract<QrContentInput, { type: 'url' }>>(
                  (prev) => ({ ...prev, url: e.target.value }),
                )
              }
            />
          </div>
        )}

        {content.type === 'text' && (
          <div className="space-y-1.5">
            <Label htmlFor="qr-text">Plain text</Label>
            <Textarea
              id="qr-text"
              rows={4}
              value={content.text}
              placeholder="Enter any plain text or note…"
              onChange={(e) =>
                onUpdateContent<Extract<QrContentInput, { type: 'text' }>>(
                  (prev) => ({ ...prev, text: e.target.value }),
                )
              }
            />
          </div>
        )}

        {content.type === 'wifi' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="qr-wifi-ssid">Network Name (SSID)</Label>
              <Input
                id="qr-wifi-ssid"
                value={content.ssid}
                placeholder="StudioGuest"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'wifi' }>>(
                    (prev) => ({ ...prev, ssid: e.target.value }),
                  )
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qr-wifi-password">Password</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  id="qr-wifi-password"
                  type={showWifiPassword ? 'text' : 'password'}
                  disabled={content.encryption === 'nopass'}
                  value={content.password}
                  placeholder={
                    content.encryption === 'nopass'
                      ? 'No password for open network'
                      : 'Wi-Fi password'
                  }
                  onChange={(e) =>
                    onUpdateContent<Extract<QrContentInput, { type: 'wifi' }>>(
                      (prev) => ({ ...prev, password: e.target.value }),
                    )
                  }
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={content.encryption === 'nopass'}
                      aria-label={
                        showWifiPassword
                          ? 'Hide Wi-Fi password'
                          : 'Show Wi-Fi password'
                      }
                      onClick={() => setShowWifiPassword((prev) => !prev)}
                      className="size-9 shrink-0"
                    >
                      {showWifiPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {showWifiPassword ? 'Hide password' : 'Show password'}
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-sm leading-none font-medium">Security</div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                {WIFI_ENCRYPTIONS.map((enc) => (
                  <Button
                    key={enc}
                    type="button"
                    size="sm"
                    variant={content.encryption === enc ? 'secondary' : 'ghost'}
                    aria-pressed={content.encryption === enc}
                    className={
                      content.encryption === enc
                        ? 'h-7 bg-card text-xs shadow-xs'
                        : 'h-7 text-xs text-muted-foreground'
                    }
                    onClick={() =>
                      onUpdateContent<
                        Extract<QrContentInput, { type: 'wifi' }>
                      >((prev) => ({ ...prev, encryption: enc }))
                    }
                  >
                    {enc === 'nopass' ? 'Open' : enc}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
              <Label htmlFor="qr-wifi-hidden" className="cursor-pointer text-xs">
                Hidden Network
              </Label>
              <Switch
                id="qr-wifi-hidden"
                checked={content.hidden}
                onCheckedChange={(checked) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'wifi' }>>(
                    (prev) => ({ ...prev, hidden: checked }),
                  )
                }
              />
            </div>
          </div>
        )}

        {content.type === 'email' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="qr-email-to">Recipient Email</Label>
              <Input
                id="qr-email-to"
                type="email"
                value={content.to}
                placeholder="hello@example.com"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'email' }>>(
                    (prev) => ({ ...prev, to: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-email-subject">Subject (optional)</Label>
              <Input
                id="qr-email-subject"
                value={content.subject}
                placeholder="Inquiry from QR"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'email' }>>(
                    (prev) => ({ ...prev, subject: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-email-body">Message Body (optional)</Label>
              <Textarea
                id="qr-email-body"
                rows={3}
                value={content.body}
                placeholder="Write a pre-filled message…"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'email' }>>(
                    (prev) => ({ ...prev, body: e.target.value }),
                  )
                }
              />
            </div>
          </div>
        )}

        {content.type === 'phone' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="text-sm leading-none font-medium">Action Mode</div>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                {(
                  [
                    ['call', 'Phone Call (tel:)'],
                    ['sms', 'SMS Text (SMSTO:)'],
                  ] as const
                ).map(([modeVal, label]) => (
                  <Button
                    key={modeVal}
                    type="button"
                    size="sm"
                    variant={content.mode === modeVal ? 'secondary' : 'ghost'}
                    aria-pressed={content.mode === modeVal}
                    className={
                      content.mode === modeVal
                        ? 'h-7 bg-card text-xs shadow-xs'
                        : 'h-7 text-xs text-muted-foreground'
                    }
                    onClick={() =>
                      onUpdateContent<
                        Extract<QrContentInput, { type: 'phone' }>
                      >((prev) => ({ ...prev, mode: modeVal }))
                    }
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qr-phone-number">Phone Number</Label>
              <Input
                id="qr-phone-number"
                type="tel"
                value={content.phone}
                placeholder="+1 555 234 5678"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'phone' }>>(
                    (prev) => ({ ...prev, phone: e.target.value }),
                  )
                }
              />
            </div>

            {content.mode === 'sms' && (
              <div className="space-y-1.5">
                <Label htmlFor="qr-phone-msg">Pre-filled SMS (optional)</Label>
                <Textarea
                  id="qr-phone-msg"
                  rows={2}
                  value={content.message}
                  placeholder="Hi there!"
                  onChange={(e) =>
                    onUpdateContent<
                      Extract<QrContentInput, { type: 'phone' }>
                    >((prev) => ({ ...prev, message: e.target.value }))
                  }
                />
              </div>
            )}
          </div>
        )}

        {content.type === 'vcard' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="qr-vc-first">First Name</Label>
              <Input
                id="qr-vc-first"
                value={content.firstName}
                placeholder="Alex"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, firstName: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-vc-last">Last Name</Label>
              <Input
                id="qr-vc-last"
                value={content.lastName}
                placeholder="Rivera"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, lastName: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-vc-org">Organization</Label>
              <Input
                id="qr-vc-org"
                value={content.organization}
                placeholder="Code Box Studios"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, organization: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-vc-title">Job Title</Label>
              <Input
                id="qr-vc-title"
                value={content.title}
                placeholder="Product Engineer"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, title: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-vc-phone">Mobile Phone</Label>
              <Input
                id="qr-vc-phone"
                type="tel"
                value={content.phone}
                placeholder="+15552345678"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, phone: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-vc-email">Email</Label>
              <Input
                id="qr-vc-email"
                type="email"
                value={content.email}
                placeholder="alex@example.com"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, email: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="qr-vc-url">Website</Label>
              <Input
                id="qr-vc-url"
                type="url"
                value={content.website}
                placeholder="https://example.com"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, website: e.target.value }),
                  )
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="qr-vc-note">Note (optional)</Label>
              <Input
                id="qr-vc-note"
                value={content.note}
                placeholder="Notes or address…"
                onChange={(e) =>
                  onUpdateContent<Extract<QrContentInput, { type: 'vcard' }>>(
                    (prev) => ({ ...prev, note: e.target.value }),
                  )
                }
              />
            </div>
          </div>
        )}

        <div
          role="status"
          aria-live="polite"
          className="min-h-5 text-xs font-medium text-destructive"
        >
          {errorMessage}
        </div>
      </CardContent>
    </Card>
  );
}
