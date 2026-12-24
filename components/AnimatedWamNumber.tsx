"use client";

import { useEffect, useRef, useState } from "react";

interface AnimatedWamNumberProps {
  value: number | null;
  className?: string;
  decimalClassName?: string;
}

/**
 * Financial-grade WAM typography: bold high-contrast integer + lighter `.xx` decimal,
 * with smooth ease-out cubic interpolation on value changes.
 */
export function AnimatedWamNumber({
  value,
  className = "",
  decimalClassName = "text-[0.65em] font-normal opacity-55",
}: AnimatedWamNumberProps) {
  const [displayValue, setDisplayValue] = useState<number | null>(value);
  const currentRef = useRef<number | null>(value);

  useEffect(() => {
    if (value === null) {
      currentRef.current = null;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplayValue(null);
      return;
    }

    const from = currentRef.current;
    if (from === null || Math.abs(value - from) < 0.005) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const durationMs = 340;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (value - from) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  if (displayValue === null) {
    return (
      <span className={`tabular-nums tracking-tight ${className}`}>—</span>
    );
  }

  const fixed = displayValue.toFixed(2);
  const [intPart, decPart] = fixed.split(".");

  return (
    <span className={`inline-flex items-baseline tabular-nums tracking-tight ${className}`}>
      <span>{intPart}</span>
      <span className={decimalClassName}>.{decPart}</span>
    </span>
  );
}
