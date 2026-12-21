"use client";

import { useState } from "react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { CalendarIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/* Form fields built from shadcn components that still submit with a normal <form>.
   Each keeps a hidden input, so they work with server actions and plain GET filters. */

const NONE = "__none__";

export type Option = { value: string; label: string };

export function SelectField({
  id,
  name,
  options,
  defaultValue = "",
  placeholder = "Choose...",
  onValueChange,
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string;
  name: string;
  options: Option[];
  defaultValue?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  // Base UI items cannot use an empty string, so "" is mapped to a sentinel.
  const items = options.map((o) => ({ value: o.value === "" ? NONE : o.value, label: o.label }));
  return (
    <>
      <input type="hidden" name={name} value={value} disabled={disabled} />
      <Select
        items={items}
        value={value === "" && !options.some((o) => o.value === "") ? null : value === "" ? NONE : value}
        onValueChange={(v) => {
          const next = !v || v === NONE ? "" : (v as string);
          setValue(next);
          onValueChange?.(next);
        }}
        disabled={disabled}
      >
        <SelectTrigger id={id} aria-label={ariaLabel} className={cn("w-full", className)}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

const parse = (s?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Calendar date picker that submits as yyyy-mm-dd. */
export function DatePicker({
  id,
  name,
  defaultValue,
  placeholder = "Pick a date",
  clearable = true,
  className,
  fromYear = 2015,
  toYear = 2040,
}: {
  id?: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
  clearable?: boolean;
  className?: string;
  fromYear?: number;
  toYear?: number;
}) {
  const [date, setDate] = useState<Date | undefined>(parse(defaultValue));
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("flex gap-1", className)}>
      <input type="hidden" name={name} value={date ? iso(date) : ""} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              className={cn("w-full justify-start font-normal", !date && "text-muted-foreground")}
            />
          }
        >
          <CalendarIcon />
          {date ? format(date, "PPP") : placeholder}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={date}
            defaultMonth={date}
            onSelect={(d) => {
              setDate(d);
              setOpen(false);
            }}
            captionLayout="dropdown"
            startMonth={new Date(fromYear, 0)}
            endMonth={new Date(toYear, 11)}
          />
        </PopoverContent>
      </Popover>
      {clearable && date && (
        <Button type="button" variant="ghost" size="icon" aria-label="Clear date" onClick={() => setDate(undefined)}>
          <XIcon />
        </Button>
      )}
    </div>
  );
}

export function CheckboxField({ id, name, defaultChecked = false, label, disabled }: { id: string; name: string; defaultChecked?: boolean; label: string; disabled?: boolean }) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <div className="flex items-center gap-2">
      <input type="hidden" name={name} value={checked ? "on" : ""} />
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(c) => setChecked(c === true)} />
      <label htmlFor={id} className="text-sm leading-none">
        {label}
      </label>
    </div>
  );
}

/** One calendar for a date range. Submits two yyyy-mm-dd fields, named by fromName and toName. */
export function DateRangePicker({
  id,
  fromName,
  toName,
  defaultFrom,
  defaultTo,
  placeholder = "Any date",
  className,
}: {
  id?: string;
  fromName: string;
  toName: string;
  defaultFrom?: string;
  defaultTo?: string;
  placeholder?: string;
  className?: string;
}) {
  const [range, setRange] = useState<DateRange | undefined>(() => {
    const from = parse(defaultFrom);
    return from || parse(defaultTo) ? { from, to: parse(defaultTo) } : undefined;
  });
  const label = range?.from
    ? range.to
      ? `${format(range.from, "LLL d, y")} - ${format(range.to, "LLL d, y")}`
      : format(range.from, "LLL d, y")
    : placeholder;
  return (
    <div className={cn("flex gap-1", className)}>
      <input type="hidden" name={fromName} value={range?.from ? iso(range.from) : ""} />
      <input type="hidden" name={toName} value={range?.to ? iso(range.to) : range?.from ? iso(range.from) : ""} />
      <Popover>
        <PopoverTrigger
          render={<Button id={id} type="button" variant="outline" className={cn("w-full justify-start font-normal", !range?.from && "text-muted-foreground")} />}
        >
          <CalendarIcon />
          {label}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar mode="range" selected={range} defaultMonth={range?.from} onSelect={setRange} numberOfMonths={2} captionLayout="dropdown" startMonth={new Date(2015, 0)} endMonth={new Date(2040, 11)} />
        </PopoverContent>
      </Popover>
      {range?.from && (
        <Button type="button" variant="ghost" size="icon" aria-label="Clear dates" onClick={() => setRange(undefined)}>
          <XIcon />
        </Button>
      )}
    </div>
  );
}
