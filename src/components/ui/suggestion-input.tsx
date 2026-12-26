"use client";
import { useId } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, Check } from "lucide-react";
import { Input } from "@/components/ui/input";

export function SuggestionInput({
  label,
  options,
  value,
  onChange,
  placeholder,
  invalid,
  className,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  invalid: boolean;
  className: string;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
        {invalid && (
          <span aria-hidden="true" className="text-red-600">
            {" "}
            *
          </span>
        )}
      </label>
      <div className="relative min-w-0">
        <Input
          id={id}
          autoComplete="off"
          maxLength={80}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={className + " pr-12"}
          aria-invalid={invalid}
        />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            type="button"
            aria-label={"Choose " + label.toLowerCase()}
            className="text-muted-foreground hover:bg-muted focus-visible:ring-ring absolute inset-y-0 right-0 grid size-11 place-items-center rounded-xl focus-visible:ring-2"
          >
            <ChevronDown className="size-4" aria-hidden="true" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              collisionPadding={12}
              className="bg-background text-foreground z-50 max-h-[min(18rem,var(--radix-dropdown-menu-content-available-height))] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border p-1 shadow-lg"
            >
              {Array.from(new Set(options)).map((option) => (
                <DropdownMenu.Item
                  key={option}
                  onSelect={() => onChange(option)}
                  className="data-[highlighted]:bg-muted flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-sm outline-none"
                >
                  {option}
                  {value === option && (
                    <Check className="size-4 shrink-0" aria-hidden="true" />
                  )}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </div>
  );
}
