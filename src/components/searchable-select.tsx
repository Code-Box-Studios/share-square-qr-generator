import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface SearchableSelectOption<T extends string | number> {
  value: T;
  label: string;
  keywords?: string;
}

interface SearchableSelectProps<T extends string | number> {
  value: T;
  options: readonly SearchableSelectOption<T>[];
  onValueChange: (value: T) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  ariaLabel: string;
  className?: string;
  triggerVariant?: 'default' | 'outline' | 'secondary' | 'ghost';
  triggerSize?: 'default' | 'sm' | 'lg' | 'icon';
  compactLabel?: string;
  align?: 'start' | 'center' | 'end';
}

/**
 * Reusable accessible pick-one dropdown built on Popover + Command (cmdk),
 * replacing native HTML <select> controls across the studio.
 */
export function SearchableSelect<T extends string | number>({
  value,
  options,
  onValueChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyLabel = 'No match found.',
  ariaLabel,
  className,
  triggerVariant = 'outline',
  triggerSize = 'sm',
  compactLabel,
  align = 'end',
}: SearchableSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((opt) => opt.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={triggerVariant}
          size={triggerSize}
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          className={cn('justify-between gap-1.5 font-medium', className)}
        >
          <span className="truncate">
            {compactLabel ?? selected?.label ?? placeholder}
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-[210px] p-0">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyLabel}</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <CommandItem
                    key={String(opt.value)}
                    value={`${opt.label} ${opt.keywords ?? ''}`}
                    onSelect={() => {
                      onValueChange(opt.value);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        'size-3.5 shrink-0',
                        isSelected ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <span className="truncate">{opt.label}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
