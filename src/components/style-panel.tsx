import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ArrowLeftRight, ImagePlus, Lock, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  SearchableSelect,
  type SearchableSelectOption,
} from '@/components/searchable-select';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { isValidLogoDataUrl } from '@/lib/qr/render-svg';
import { normalizeHex } from '@/lib/qr/scannability';
import type {
  DotStyle,
  ErrorCorrectionLevel,
  EyeStyle,
  FrameStyle,
  GradientAngle,
  QrPreset,
  QrStyleConfig,
} from '@/lib/qr/types';
import { cn } from '@/lib/utils';

const MAX_LOGO_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);

const ANGLE_OPTIONS: readonly SearchableSelectOption<GradientAngle>[] = [
  { value: 0, label: '0° Horizontal' },
  { value: 45, label: '45° Diagonal Up' },
  { value: 90, label: '90° Vertical' },
  { value: 135, label: '135° Diagonal Down' },
];

const EC_LEVELS: readonly { level: ErrorCorrectionLevel; desc: string }[] = [
  { level: 'L', desc: '7%' },
  { level: 'M', desc: '15%' },
  { level: 'Q', desc: '25%' },
  { level: 'H', desc: '30%' },
];

interface StylePanelProps {
  style: QrStyleConfig;
  presets: readonly QrPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: QrPreset) => void;
  onUpdateStyle: (updater: (prev: QrStyleConfig) => QrStyleConfig) => void;
  onSelectFrameType: (type: FrameStyle) => void;
  onSwapColors: () => void;
}

interface ColorFieldProps {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (next: string) => void;
}

function ColorField({
  id,
  label,
  value,
  disabled = false,
  onChange,
}: ColorFieldProps) {
  const pickerHex = normalizeHex(value);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          disabled={disabled}
          value={pickerHex}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-card p-1 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <Input
          id={id}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="font-mono text-xs uppercase"
          maxLength={7}
        />
      </div>
    </div>
  );
}

export function StylePanel({
  style,
  presets,
  activePresetId,
  onSelectPreset,
  onUpdateStyle,
  onSelectFrameType,
  onSwapColors,
}: StylePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const activePreset = presets.find((p) => p.id === activePresetId);
  const effectiveEc: ErrorCorrectionLevel = style.logo ? 'H' : style.ecLevel;

  const processLogoFile = (file: File | undefined) => {
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      toast.error('Please upload a PNG, JPG, SVG, or WebP image.');
      return;
    }
    if (file.size === 0) {
      toast.error('Logo image file is empty.');
      return;
    }
    if (file.size > MAX_LOGO_FILE_BYTES) {
      toast.error('Logo image must be 2 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (
        typeof reader.result !== 'string' ||
        !isValidLogoDataUrl(reader.result)
      ) {
        toast.error('Logo image format could not be verified.');
        return;
      }
      const dataUrl = reader.result;
      onUpdateStyle((prev) => ({
        ...prev,
        logo: {
          dataUrl,
          scale: prev.logo?.scale ?? 0.22,
          showBadge: prev.logo?.showBadge ?? true,
        },
      }));
      toast.success('Logo added and error correction locked to H (30%).');
    };
    reader.onerror = () => {
      toast.error('Unable to read logo image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    processLogoFile(file);
  };

  const handleLogoDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingLogo(true);
  };

  const handleLogoDragLeave = () => {
    setIsDraggingLogo(false);
  };

  const handleLogoDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingLogo(false);
    processLogoFile(event.dataTransfer.files?.[0]);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b pb-3.5">
        <CardTitle className="text-sm font-bold">2. Customize Look</CardTitle>
        <span className="rounded-full border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
          {activePreset ? activePreset.name : 'Custom Style'}
        </span>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Preset Selector Grid */}
        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          role="group"
          aria-label="Style presets"
        >
          {presets.map((preset) => {
            const isSelected = activePresetId === preset.id;
            const swatchFill = preset.style.fgGradientEnabled
              ? `linear-gradient(135deg, ${preset.style.fgColor}, ${preset.style.fgColorEnd})`
              : preset.style.fgColor;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectPreset(preset)}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                  isSelected
                    ? 'border-primary bg-accent/60'
                    : 'bg-background hover:border-input hover:bg-muted/50',
                )}
              >
                <span
                  className="grid size-6 shrink-0 place-items-center rounded-md border border-black/10"
                  style={{ backgroundColor: preset.style.bgColor }}
                  aria-hidden="true"
                >
                  <span
                    className="size-3 rounded-[3px]"
                    style={{ background: swatchFill }}
                  />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-foreground">
                    {preset.name}
                  </span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {preset.subtitle}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* 5 Customization Sub-Tabs */}
        <Tabs defaultValue="style" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="style" className="text-xs">
              Style
            </TabsTrigger>
            <TabsTrigger value="colors" className="text-xs">
              Colors
            </TabsTrigger>
            <TabsTrigger value="logo" className="text-xs">
              Logo
            </TabsTrigger>
            <TabsTrigger value="frame" className="text-xs">
              Frame
            </TabsTrigger>
            <TabsTrigger value="advanced" className="text-xs">
              Advanced
            </TabsTrigger>
          </TabsList>

          {/* STYLE TAB */}
          <TabsContent value="style" className="space-y-4 pt-3">
            <div className="space-y-2">
              <div className="text-sm leading-none font-medium">
                Module (Dot) Shape
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    {
                      id: 'square',
                      label: 'Square',
                      glyph: (
                        <>
                          <rect x="3" y="3" width="8" height="8" fill="currentColor" />
                          <rect x="13" y="13" width="8" height="8" fill="currentColor" />
                          <rect x="13" y="3" width="8" height="8" fill="currentColor" />
                        </>
                      ),
                    },
                    {
                      id: 'rounded',
                      label: 'Rounded',
                      glyph: (
                        <>
                          <rect x="3" y="3" width="8" height="8" rx="2.5" fill="currentColor" />
                          <rect x="13" y="13" width="8" height="8" rx="2.5" fill="currentColor" />
                          <rect x="13" y="3" width="8" height="8" rx="2.5" fill="currentColor" />
                        </>
                      ),
                    },
                    {
                      id: 'dots',
                      label: 'Dots',
                      glyph: (
                        <>
                          <circle cx="7" cy="7" r="4" fill="currentColor" />
                          <circle cx="17" cy="17" r="4" fill="currentColor" />
                          <circle cx="17" cy="7" r="4" fill="currentColor" />
                        </>
                      ),
                    },
                    {
                      id: 'diamond',
                      label: 'Diamond',
                      glyph: (
                        <>
                          <polygon points="7,2 12,7 7,12 2,7" fill="currentColor" />
                          <polygon points="17,12 22,17 17,22 12,17" fill="currentColor" />
                          <polygon points="17,2 22,7 17,12 12,7" fill="currentColor" />
                        </>
                      ),
                    },
                  ] as const satisfies readonly {
                    id: DotStyle;
                    label: string;
                    glyph: React.ReactNode;
                  }[]
                ).map((item) => {
                  const active = style.dotStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateStyle((prev) => ({
                          ...prev,
                          dotStyle: item.id,
                        }))
                      }
                      className={cn(
                        'flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                        active
                          ? 'border-primary bg-accent/60 text-accent-foreground'
                          : 'bg-background text-foreground hover:bg-muted/50',
                      )}
                    >
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        {item.glyph}
                      </svg>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm leading-none font-medium">
                Corner Finder Eye Style
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'square',
                      label: 'Square',
                      glyph: (
                        <>
                          <rect
                            x="3"
                            y="3"
                            width="18"
                            height="18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                          />
                          <rect x="8" y="8" width="8" height="8" fill="currentColor" />
                        </>
                      ),
                    },
                    {
                      id: 'rounded',
                      label: 'Rounded',
                      glyph: (
                        <>
                          <rect
                            x="3"
                            y="3"
                            width="18"
                            height="18"
                            rx="5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                          />
                          <rect
                            x="8"
                            y="8"
                            width="8"
                            height="8"
                            rx="2"
                            fill="currentColor"
                          />
                        </>
                      ),
                    },
                    {
                      id: 'circle',
                      label: 'Circle',
                      glyph: (
                        <>
                          <circle
                            cx="12"
                            cy="12"
                            r="9"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                          />
                          <circle cx="12" cy="12" r="4" fill="currentColor" />
                        </>
                      ),
                    },
                  ] as const satisfies readonly {
                    id: EyeStyle;
                    label: string;
                    glyph: React.ReactNode;
                  }[]
                ).map((item) => {
                  const active = style.eyeStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateStyle((prev) => ({
                          ...prev,
                          eyeStyle: item.id,
                        }))
                      }
                      className={cn(
                        'flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                        active
                          ? 'border-primary bg-accent/60 text-accent-foreground'
                          : 'bg-background text-foreground hover:bg-muted/50',
                      )}
                    >
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        {item.glyph}
                      </svg>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </TabsContent>

          {/* COLORS TAB */}
          <TabsContent value="colors" className="space-y-3.5 pt-3">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end">
              <ColorField
                id="qr-fg-color"
                label="Foreground"
                value={style.fgColor}
                onChange={(val) =>
                  onUpdateStyle((prev) => ({ ...prev, fgColor: val }))
                }
              />

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={onSwapColors}
                    aria-label="Swap foreground and background colors"
                    className="size-9 justify-self-center"
                  >
                    <ArrowLeftRight className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Swap foreground &amp; background</TooltipContent>
              </Tooltip>

              <ColorField
                id="qr-bg-color"
                label="Background"
                value={style.bgColor}
                disabled={style.transparentBg}
                onChange={(val) =>
                  onUpdateStyle((prev) => ({ ...prev, bgColor: val }))
                }
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-3 py-2.5">
              <div>
                <Label
                  htmlFor="qr-gradient-switch"
                  className="cursor-pointer text-xs font-semibold"
                >
                  Linear Gradient Foreground
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Both start and end stops are verified for scan contrast.
                </p>
              </div>
              <Switch
                id="qr-gradient-switch"
                checked={style.fgGradientEnabled}
                onCheckedChange={(checked) =>
                  onUpdateStyle((prev) => ({
                    ...prev,
                    fgGradientEnabled: checked,
                  }))
                }
              />
            </div>

            {style.fgGradientEnabled && (
              <div className="grid gap-3 sm:grid-cols-2">
                <ColorField
                  id="qr-fg-end-color"
                  label="Gradient End Stop"
                  value={style.fgColorEnd}
                  onChange={(val) =>
                    onUpdateStyle((prev) => ({ ...prev, fgColorEnd: val }))
                  }
                />
                <div className="space-y-1.5">
                  <div className="text-sm leading-none font-medium">
                    Gradient Angle
                  </div>
                  <SearchableSelect
                    value={style.fgGradientAngle}
                    options={ANGLE_OPTIONS}
                    onValueChange={(angle) =>
                      onUpdateStyle((prev) => ({
                        ...prev,
                        fgGradientAngle: angle,
                      }))
                    }
                    ariaLabel="Select foreground gradient angle"
                    searchPlaceholder="Search angle…"
                    className="h-9 w-full"
                    triggerSize="default"
                    align="start"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-3 py-2.5">
              <div>
                <Label
                  htmlFor="qr-transparent-switch"
                  className="cursor-pointer text-xs font-semibold"
                >
                  Transparent Background
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Reveals checkerboard in preview; keeps caption frames solid.
                </p>
              </div>
              <Switch
                id="qr-transparent-switch"
                checked={style.transparentBg}
                onCheckedChange={(checked) =>
                  onUpdateStyle((prev) => ({
                    ...prev,
                    transparentBg: checked,
                  }))
                }
              />
            </div>
          </TabsContent>

          {/* LOGO TAB */}
          <TabsContent value="logo" className="space-y-3.5 pt-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              aria-label="Upload center logo image"
              onChange={handleLogoUpload}
              className="hidden"
            />

            <div
              data-testid="logo-dropzone"
              onDragOver={handleLogoDragOver}
              onDragLeave={handleLogoDragLeave}
              onDrop={handleLogoDrop}
              className={cn(
                'flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed p-3.5 transition-colors',
                isDraggingLogo
                  ? 'border-primary bg-accent/50'
                  : 'bg-muted/30',
              )}
            >
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-foreground">
                  Center Logo Overlay
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Drag &amp; drop or choose PNG, JPG, SVG, or WebP up to 2 MB. Processed 100% locally.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5"
                >
                  <ImagePlus className="size-3.5" />
                  {style.logo ? 'Replace Logo' : 'Upload Logo'}
                </Button>
                {style.logo && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Remove center logo"
                        onClick={() =>
                          onUpdateStyle((prev) => ({ ...prev, logo: null }))
                        }
                        className="size-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Remove logo</TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>

            {style.logo && (
              <div className="space-y-3 rounded-xl border bg-background p-3">
                <div className="flex items-center gap-2 rounded-lg bg-accent/60 px-2.5 py-2 text-[11px] font-medium text-accent-foreground">
                  <Lock className="size-3.5 shrink-0" />
                  Error Correction is locked to H (30%) so cleared center modules stay scannable.
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-sm leading-none font-medium">
                      Logo Size
                    </span>
                    <span className="font-mono font-semibold">
                      {Math.round(style.logo.scale * 100)}%
                    </span>
                  </div>
                  <Slider
                    aria-label="Logo size percentage"
                    min={15}
                    max={30}
                    step={1}
                    value={[Math.round(style.logo.scale * 100)]}
                    onValueChange={([pct]) =>
                      onUpdateStyle((prev) =>
                        prev.logo
                          ? {
                              ...prev,
                              logo: { ...prev.logo, scale: pct / 100 },
                            }
                          : prev,
                      )
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                  <Label
                    htmlFor="qr-logo-badge"
                    className="cursor-pointer text-xs font-medium"
                  >
                    Protective Backing Plate
                  </Label>
                  <Switch
                    id="qr-logo-badge"
                    checked={style.logo.showBadge}
                    onCheckedChange={(checked) =>
                      onUpdateStyle((prev) =>
                        prev.logo
                          ? {
                              ...prev,
                              logo: { ...prev.logo, showBadge: checked },
                            }
                          : prev,
                      )
                    }
                  />
                </div>
              </div>
            )}
          </TabsContent>

          {/* FRAME TAB */}
          <TabsContent value="frame" className="space-y-3.5 pt-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'bottom-pill', label: 'Bottom Pill' },
                  { id: 'bottom-bar', label: 'Bottom Bar' },
                  { id: 'card-frame', label: 'Card Frame' },
                ] as const satisfies readonly { id: FrameStyle; label: string }[]
              ).map((item) => {
                const active = style.frame.type === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectFrameType(item.id)}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                      active
                        ? 'border-primary bg-accent/60 text-accent-foreground'
                        : 'bg-background text-foreground hover:bg-muted/50',
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="qr-frame-caption">Caption Text</Label>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {style.frame.text.length}/32
                  </span>
                </div>
                <Input
                  id="qr-frame-caption"
                  disabled={style.frame.type === 'none'}
                  maxLength={32}
                  value={style.frame.text}
                  placeholder="Scan me"
                  onChange={(e) =>
                    onUpdateStyle((prev) => ({
                      ...prev,
                      frame: {
                        ...prev.frame,
                        text: e.target.value.slice(0, 32),
                      },
                    }))
                  }
                />
              </div>

              <ColorField
                id="qr-frame-color"
                label="Frame Color"
                value={style.frame.color}
                disabled={style.frame.type === 'none'}
                onChange={(val) =>
                  onUpdateStyle((prev) => ({
                    ...prev,
                    frame: { ...prev.frame, color: val },
                  }))
                }
              />
            </div>
          </TabsContent>

          {/* ADVANCED TAB */}
          <TabsContent value="advanced" className="space-y-4 pt-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm leading-none font-medium">
                  Error Correction Level
                </div>
                {style.logo && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">
                    <Lock className="size-3" />
                    Locked to H for logo
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-muted p-1">
                {EC_LEVELS.map(({ level, desc }) => {
                  const selected = effectiveEc === level;
                  return (
                    <Button
                      key={level}
                      type="button"
                      size="sm"
                      disabled={Boolean(style.logo)}
                      variant={selected ? 'secondary' : 'ghost'}
                      aria-pressed={selected}
                      onClick={() =>
                        onUpdateStyle((prev) => ({ ...prev, ecLevel: level }))
                      }
                      className={cn(
                        'h-auto flex-col py-1.5 text-xs',
                        selected
                          ? 'bg-card shadow-xs'
                          : 'text-muted-foreground',
                      )}
                    >
                      <span className="font-bold">{level}</span>
                      <span className="text-[10px] opacity-75">{desc}</span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-sm leading-none font-medium">
                  Quiet Zone Margin
                </span>
                <span className="font-mono font-semibold">
                  {style.quietZone} modules
                </span>
              </div>
              <Slider
                aria-label="Quiet zone modules"
                min={2}
                max={8}
                step={1}
                value={[style.quietZone]}
                onValueChange={([val]) =>
                  onUpdateStyle((prev) => ({ ...prev, quietZone: val }))
                }
              />
              <p className="text-[11px] text-muted-foreground">
                ISO-18004 recommends 4 or more quiet modules around the matrix.
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
