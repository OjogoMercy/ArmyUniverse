"use client";

import { createContext, use, useState } from "react";
import { LIGHTSTICK_COLOURS } from "@/lib/constants";
import { Lightstick } from "@/components/art";

type Ctx = { key: string; hex: string; setKey: (k: string) => void };
const StickColourContext = createContext<Ctx | null>(null);

/** The landing page's lightstick colour tints the hero, CTAs and stars. */
export function StickColourProvider({ children }: { children: React.ReactNode }) {
  const [key, setKey] = useState<string>("lavender");
  const hex = LIGHTSTICK_COLOURS.find((c) => c.key === key)?.hex ?? LIGHTSTICK_COLOURS[0].hex;
  return <StickColourContext value={{ key, hex, setKey }}>{children}</StickColourContext>;
}

export function useStickColour() {
  const ctx = use(StickColourContext);
  if (!ctx) throw new Error("useStickColour must be used inside StickColourProvider");
  return ctx;
}

/** Small pieces of the static page that follow the chosen colour. */
export function StickTint({ children }: { children: React.ReactNode }) {
  const { hex } = useStickColour();
  return <span style={{ color: hex }}>{children}</span>;
}

export function StickIcon({ width = 17, detailed = false }: { width?: number; detailed?: boolean }) {
  const { hex } = useStickColour();
  return <Lightstick color={hex} width={width} detailed={detailed} />;
}

export function StickOrb({ bg = "bg-night" }: { bg?: string }) {
  const { hex } = useStickColour();
  return (
    <span aria-hidden className={`w-11 h-11 rounded-full ${bg} flex items-center justify-center shrink-0`}>
      <Lightstick color={hex} width={17} />
    </span>
  );
}
