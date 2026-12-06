import { History, Moon, RotateCcw, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface HeaderProps {
  historyCount: number;
  resolvedTheme: 'light' | 'dark';
  onOpenHistory: () => void;
  onReset: () => void;
  onToggleTheme: () => void;
}

export function Header({
  historyCount,
  resolvedTheme,
  onOpenHistory,
  onReset,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="2"
              y="2"
              width="8"
              height="8"
              rx="2"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
            />
            <rect
              x="4.7"
              y="4.7"
              width="2.6"
              height="2.6"
              rx="0.6"
              fill="var(--primary)"
            />
            <rect
              x="14"
              y="2"
              width="8"
              height="8"
              rx="2"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
            />
            <rect
              x="16.7"
              y="4.7"
              width="2.6"
              height="2.6"
              rx="0.6"
              fill="var(--primary)"
            />
            <rect
              x="2"
              y="14"
              width="8"
              height="8"
              rx="2"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
            />
            <rect
              x="4.7"
              y="16.7"
              width="2.6"
              height="2.6"
              rx="0.6"
              fill="var(--primary)"
            />
            <rect
              x="14"
              y="14"
              width="3.5"
              height="3.5"
              rx="1"
              fill="currentColor"
            />
            <rect
              x="18.5"
              y="18.5"
              width="3.5"
              height="3.5"
              rx="1"
              fill="var(--primary)"
            />
          </svg>
          <span className="truncate text-base font-bold tracking-tight">
            Share Square
          </span>
          <span className="hidden rounded-full border bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground sm:inline-flex">
            QR Studio
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenHistory}
            className="gap-1.5"
          >
            <History className="size-3.5" />
            <span>History</span>
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
              {historyCount}
            </span>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onReset}
                aria-label="Reset studio to defaults"
                className="gap-1.5"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Reset studio to defaults</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onToggleTheme}
                aria-label={
                  resolvedTheme === 'dark'
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
                }
                className="size-8"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="size-4" />
                ) : (
                  <Moon className="size-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </header>
  );
}
