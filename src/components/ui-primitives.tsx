"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export function SectionHeader({
  index,
  title,
  subtitle,
}: {
  index: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="border-b border-[#E5E7EB] pb-4 mb-6 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-xs font-semibold tracking-wider text-[#52525B]">
          {index}/
        </span>
        <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[#09090B] uppercase">
          {title}
        </h2>
      </div>
      {subtitle ? (
        <p className="text-xs sm:text-sm text-[#52525B]">{subtitle}</p>
      ) : null}
    </div>
  );
}

export function TierBadge({ tier }: { tier: "frontier" | "mid" | "small" }) {
  const styles = {
    frontier: "bg-[#09090B] text-white border-[#09090B]",
    mid: "bg-[#F4F4F5] text-[#18181B] border-[#D4D4D8]",
    small: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
  }[tier];

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-medium uppercase tracking-wider border ${styles}`}
    >
      {tier}
    </span>
  );
}

export function InferredPill({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span
      title="Extracted by Gemini plain-English parser; edit to confirm"
      className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]"
    >
      INFERRED
    </span>
  );
}

export function InfoTooltip({ content }: { content: string }) {
  return (
    <TooltipPrimitive.Provider delayDuration={150}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>
          <button
            type="button"
            aria-label={content}
            className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#D4D4D8] text-[10px] font-mono text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] focus:outline-none focus:ring-2 focus:ring-[#09090B]"
          >
            ?
          </button>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            sideOffset={6}
            className="z-50 max-w-xs border border-[#E5E7EB] bg-[#09090B] px-3 py-2 text-xs text-white shadow-sm"
          >
            {content}
            <TooltipPrimitive.Arrow className="fill-[#09090B]" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

export function FaqAccordion({
  items,
}: {
  items: Array<{ id: string; question: string; answer: ReactNode }>;
}) {
  return (
    <AccordionPrimitive.Root
      type="single"
      collapsible
      className="border border-[#E5E7EB] bg-white divide-y divide-[#E5E7EB]"
    >
      {items.map((item) => (
        <AccordionPrimitive.Item key={item.id} value={item.id}>
          <AccordionPrimitive.Header>
            <AccordionPrimitive.Trigger className="group flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-[#09090B] hover:bg-[#FAFAFA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#09090B]">
              <span>{item.question}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[#52525B] transition-transform duration-200 group-data-[state=open]:rotate-180"
                aria-hidden="true"
              />
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="px-5 pb-4 text-sm leading-relaxed text-[#52525B]">
            {item.answer}
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}
