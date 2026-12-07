import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  SearchableSelect,
  type SearchableSelectOption,
} from '@/components/searchable-select';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  buildExportFilename,
  copyPngToClipboard,
  downloadPng,
  downloadSvg,
} from '@/lib/qr/export';
import { parseSvgViewBox } from '@/lib/qr/render-svg';
import type {
  ExportResolution,
  MatrixBuildResult,
  PayloadEncodeResult,
  QrContentType,
  QrStyleConfig,
  ScannabilityResult,
} from '@/lib/qr/types';
import { cn } from '@/lib/utils';

const BASE_RESOLUTIONS: readonly {
  value: ExportResolution;
  keywords: string;
}[] = [
  { value: 512, keywords: 'small web' },
  { value: 1024, keywords: 'standard' },
  { value: 2048, keywords: 'hd print' },
  { value: 4096, keywords: '4k ultra print' },
];

interface PreviewDockProps {
  activeType: QrContentType;
  style: QrStyleConfig;
  encodedPayload: PayloadEncodeResult;
  matrixResult: MatrixBuildResult | null;
  currentSvg: string | null;
  lastValidSvg: string;
  scannability: ScannabilityResult;
  onRecordExport: () => void;
}

export function PreviewDock({
  activeType,
  style,
  encodedPayload,
  matrixResult,
  currentSvg,
  lastValidSvg,
  scannability,
  onRecordExport,
}: PreviewDockProps) {
  const [resolution, setResolution] = useState<ExportResolution>(1024);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const isExportable = Boolean(currentSvg);
  const displaySvg = currentSvg ?? lastValidSvg;
  const viewBox = displaySvg ? parseSvgViewBox(displaySvg) : null;
  const resolutionOptions: SearchableSelectOption<ExportResolution>[] =
    BASE_RESOLUTIONS.map(({ value, keywords }) => {
      if (!viewBox) {
        return { value, label: `${value} px width`, keywords };
      }
      const height = Math.round(value * (viewBox.height / viewBox.width));
      return { value, label: `${value} × ${height} px`, keywords };
    });
  const pauseMessage = !encodedPayload.ok
    ? encodedPayload.message
    : matrixResult && !matrixResult.ok
      ? matrixResult.message
      : null;

  const statusConfig =
    scannability.status === 'good'
      ? {
          label: 'Scan-ready',
          badgeClass:
            'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
          Icon: CheckCircle2,
        }
      : scannability.status === 'warning'
        ? {
            label: 'Check scan',
            badgeClass:
              'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
            Icon: AlertTriangle,
          }
        : {
            label: "Won't scan",
            badgeClass:
              'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
            Icon: XCircle,
          };

  const ratioLabel = style.transparentBg
    ? 'Transparent'
    : `${scannability.contrastRatio.toFixed(1)}:1`;

  const handleCopyPayload = async () => {
    if (!encodedPayload.ok) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.writeText !== 'function'
    ) {
      toast.error('Clipboard is unavailable — copy the payload text manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(encodedPayload.payload);
      setCopiedPayload(true);
      toast.success('Encoded payload copied.');
      setTimeout(() => setCopiedPayload(false), 1600);
    } catch {
      toast.error('Unable to copy payload to clipboard.');
    }
  };

  const handleDownloadSvg = () => {
    if (!currentSvg) return;
    const filename = buildExportFilename(activeType, 'svg');
    downloadSvg(currentSvg, filename);
    onRecordExport();
    toast.success(`Downloaded ${filename}`);
  };

  const handleDownloadPng = async () => {
    if (!currentSvg || isExportingPng) return;
    setIsExportingPng(true);
    try {
      const filename = buildExportFilename(activeType, 'png');
      await downloadPng(currentSvg, resolution, filename);
      onRecordExport();
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error('Unable to export PNG image.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleCopyImage = async () => {
    if (!currentSvg) return;
    const result = await copyPngToClipboard(currentSvg, 1024);
    if (result.ok) {
      onRecordExport();
      toast.success('Copied 1024px PNG image to clipboard.');
    } else if (result.reason === 'unsupported') {
      toast.error('Clipboard image copy is not supported here — use Download PNG instead.');
    } else if (result.reason === 'denied') {
      toast.error('Clipboard permission denied — allow clipboard access or download PNG.');
    } else {
      toast.error('Failed to copy image to clipboard.');
    }
  };

  const StatusIcon = statusConfig.Icon;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b pb-3.5">
        <button
          type="button"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen((prev) => !prev)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
            statusConfig.badgeClass,
          )}
        >
          <StatusIcon className="size-3.5 shrink-0" />
          <span>
            {ratioLabel} · {statusConfig.label}
          </span>
        </button>

        {matrixResult && matrixResult.ok && (
          <span className="rounded-full border bg-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
            v{matrixResult.version} · {matrixResult.size}×{matrixResult.size} · EC{' '}
            {matrixResult.effectiveEc}
          </span>
        )}
      </CardHeader>

      <CardContent className="space-y-3.5 pt-4">
        {detailsOpen && (
          <div className="space-y-1 rounded-xl border bg-muted/50 p-3 text-xs text-foreground">
            {scannability.issues.length === 0 ? (
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-3.5 shrink-0" />
                Contrast ≥ 4.5:1, dark-on-light polarity, and ISO quiet zone verified.
              </div>
            ) : (
              scannability.issues.map((issue) => (
                <div key={issue.code} className="flex items-start gap-1.5">
                  <span
                    className={
                      issue.severity === 'error'
                        ? 'font-bold text-rose-600 dark:text-rose-400'
                        : 'font-bold text-amber-600 dark:text-amber-400'
                    }
                  >
                    •
                  </span>
                  <span>{issue.message}</span>
                </div>
              ))
            )}
          </div>
        )}

        {/* QR Preview Stage */}
        <div
          data-testid="qr-stage"
          className={cn(
            'relative flex min-h-[296px] items-center justify-center overflow-hidden rounded-xl border p-5',
            style.transparentBg ? 'qr-checkerboard' : 'bg-muted/60',
          )}
        >
          {displaySvg ? (
            <div
              data-testid="qr-svg-container"
              className={cn(
                'w-full max-w-[280px] transition-opacity [&>svg]:block [&>svg]:h-auto [&>svg]:w-full [&>svg]:drop-shadow-sm',
                !isExportable && 'opacity-35 grayscale',
              )}
              dangerouslySetInnerHTML={{ __html: displaySvg }}
            />
          ) : (
            <div className="flex aspect-square w-full max-w-[240px] items-center justify-center rounded-xl border border-dashed bg-card p-6 text-center text-xs text-muted-foreground">
              Enter valid content to render your QR code.
            </div>
          )}

          {pauseMessage && (
            <div
              role="alert"
              className="pointer-events-none absolute inset-4 flex items-center justify-center"
            >
              <div className="max-w-[260px] rounded-xl border border-destructive/40 bg-card/95 px-3.5 py-2.5 text-center shadow-md backdrop-blur-xs">
                <div className="text-xs font-bold text-destructive">
                  Export Paused
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {pauseMessage}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Exact Encoded Payload Readout */}
        <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/50 px-3 py-2">
          <pre
            data-testid="payload-readout"
            className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground/85"
          >
            {encodedPayload.ok
              ? encodedPayload.payload
              : 'Fix content input to generate payload'}
          </pre>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!encodedPayload.ok}
                aria-label="Copy encoded payload string"
                onClick={handleCopyPayload}
                className="size-7 shrink-0"
              >
                {copiedPayload ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Copy className="size-3.5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy encoded payload</TooltipContent>
          </Tooltip>
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap gap-2">
          <div className="flex flex-1 basis-[185px]">
            <Button
              type="button"
              disabled={!isExportable || isExportingPng}
              onClick={handleDownloadPng}
              className="flex-1 rounded-r-none"
            >
              <Download className="size-4" />
              <span>Download PNG ({resolution}px)</span>
            </Button>
            <SearchableSelect
              value={resolution}
              options={resolutionOptions}
              onValueChange={setResolution}
              ariaLabel="Choose PNG export resolution"
              searchPlaceholder="Search resolution…"
              triggerVariant="default"
              triggerSize="default"
              compactLabel={`${resolution}px`}
              className="rounded-l-none border-l border-primary-foreground/20 px-2.5"
              align="end"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={!isExportable}
            onClick={handleDownloadSvg}
            className="flex-1 basis-[120px]"
          >
            Download SVG
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={!isExportable}
            onClick={handleCopyImage}
            className="flex-1 basis-[120px]"
          >
            Copy Image
          </Button>
        </div>

        <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[11px] text-muted-foreground">
          <Lock className="size-3 shrink-0" />
          Generated 100% in your browser — nothing is uploaded or tracked.
        </p>
      </CardContent>
    </Card>
  );
}
