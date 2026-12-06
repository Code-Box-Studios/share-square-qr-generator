import { History, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { HistoryItem, QrContentType } from '@/lib/qr/types';

const TYPE_LABELS: Record<QrContentType, string> = {
  url: 'URL',
  text: 'Text',
  wifi: 'Wi-Fi',
  email: 'Email',
  phone: 'Phone',
  vcard: 'Contact',
};

interface HistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: HistoryItem[];
  onLoadItem: (item: HistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryDialog({
  open,
  onOpenChange,
  items,
  onLoadItem,
  onDeleteItem,
  onClearAll,
}: HistoryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <History className="size-4 text-primary" />
                Recent Local History
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs">
                Stored only in your browser (<code className="font-mono">localStorage</code>, max 12 items).
              </DialogDescription>
            </div>
            {items.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClearAll}
              >
                Clear All
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
              No saved exports yet. Download an SVG/PNG or copy an image to save it here locally.
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-xl border bg-background p-2 transition-colors hover:border-input"
              >
                <button
                  type="button"
                  onClick={() => {
                    onLoadItem(item);
                    onOpenChange(false);
                  }}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="size-5 shrink-0 rounded-md border"
                      style={{
                        background: item.style.fgGradientEnabled
                          ? `linear-gradient(135deg, ${item.style.fgColor}, ${item.style.fgColorEnd})`
                          : item.style.fgColor,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {item.label}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground/80">
                          {TYPE_LABELS[item.content.type]}
                        </span>
                        <span>{formatTimestamp(item.createdAt)}</span>
                        {item.logoOmitted && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                            Large logo omitted
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${item.label} from history`}
                      onClick={() => onDeleteItem(item.id)}
                      className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      <X className="sr-only" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Remove item</TooltipContent>
                </Tooltip>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
