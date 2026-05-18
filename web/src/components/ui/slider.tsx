"use client";

/**
 * Slider — shadcn-flavor wrapper sobre @base-ui/react/slider.
 * Sprint J1.
 *
 * API minimal:
 *   <Slider value={5} min={0} max={10} step={0.5} onChange={fn} ariaLabel="..." />
 *
 * Estilo coherente con el resto del proyecto (amber primary, focus rings).
 */
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import * as React from "react";

import { cn } from "@/lib/utils";

type Props = {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
};

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  ariaLabel,
  className,
  disabled,
}: Props) {
  return (
    <SliderPrimitive.Root
      value={value}
      min={min}
      max={max}
      step={step}
      onValueChange={(v) => {
        if (typeof v === "number") onChange(v);
        else if (Array.isArray(v) && typeof v[0] === "number") onChange(v[0]);
      }}
      disabled={disabled}
      className={cn(
        "relative flex w-full select-none items-center py-3",
        disabled && "opacity-50",
        className,
      )}
    >
      <SliderPrimitive.Control className="relative flex h-5 w-full items-center">
        <SliderPrimitive.Track className="relative h-1.5 w-full grow rounded-full bg-muted">
          <SliderPrimitive.Indicator className="absolute h-full rounded-full bg-primary" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={ariaLabel}
          className="block size-5 rounded-full border-2 border-primary bg-background shadow-md transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 disabled:pointer-events-none"
        />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}
