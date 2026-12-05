import React from "react";

/**
 * Hani's part-badge system (interface pack, page 2):
 * colour + shape + number identify a part redundantly, so it survives
 * greyscale printing, glare, colour-blindness, low literacy and any
 * language. The same badge is printed on the physical part bag, so the
 * screen maps to the pile of parts on the floor.
 *
 * Shape is assigned by the part's position in the session's parts list —
 * deterministic, so badge #3 is a diamond on every screen and print.
 */

export type BadgeShape = "circle" | "square" | "diamond" | "triangle";

export const BADGE_SHAPES: BadgeShape[] = ["circle", "square", "diamond", "triangle"];

/** Hani's exact badge colours — distinct in hue AND in greyscale. */
export const BADGE_COLORS = ["#2E6B5E", "#3A322A", "#8F3B2B", "#1E5F5B"];

export function badgeFor(partIndex: number): { shape: BadgeShape; color: string; number: number } {
  return {
    shape: BADGE_SHAPES[partIndex % BADGE_SHAPES.length],
    color: BADGE_COLORS[partIndex % BADGE_COLORS.length],
    number: partIndex + 1,
  };
}

interface PartBadgeProps {
  shape: BadgeShape;
  color: string;
  number: number;
  size?: number;
  /** true when this badge appears on a physical print (part bag label) */
  withLabel?: string;
}

export const PartBadge: React.FC<PartBadgeProps> = ({ shape, color, number, size = 32, withLabel }) => {
  const label = withLabel ? <span className="ml-2 text-xs font-bold text-ink">{withLabel}</span> : null;
  const badge = (() => {
    const s = `${size}px`;
    const num = (
      <span
        style={{ fontSize: size * 0.45, lineHeight: 1 }}
        className="flex h-full w-full items-center justify-center font-black text-white"
      >
        {number}
      </span>
    );
    switch (shape) {
      case "circle":
        return (
          <div style={{ width: s, height: s, backgroundColor: color }} className="flex rounded-full">
            {num}
          </div>
        );
      case "square":
        return (
          <div style={{ width: s, height: s, backgroundColor: color }} className="flex rounded-md">
            {num}
          </div>
        );
      case "diamond":
        return (
          <div style={{ width: s, height: s, backgroundColor: color }} className="flex rotate-45 rounded-md">
            <span style={{ transform: "rotate(-45deg)" }} className="flex h-full w-full items-center justify-center">
              {num}
            </span>
          </div>
        );
      case "triangle":
        return (
          <div
            style={{
              width: 0,
              height: 0,
              borderLeft: `${size / 2}px solid transparent`,
              borderRight: `${size / 2}px solid transparent`,
              borderBottom: `${size}px solid ${color}`,
            }}
            className="relative"
          >
            <span
              style={{
                position: "absolute",
                top: size * 0.55,
                left: -size / 2,
                width: size,
                textAlign: "center",
                fontSize: size * 0.4,
              }}
              className="font-black text-white"
            >
              {number}
            </span>
          </div>
        );
    }
  })();
  return (
    <span className="inline-flex items-center">
      {badge}
      {label}
    </span>
  );
};

/**
 * The "Before You Screw" alignment gate (page 7): one question, two
 * thumbnails, yes / not yet — checked BEFORE the irreversible action.
 * "Not yet" returns to the same step with the correct face highlighted;
 * it never punishes.
 */
interface AlignmentGateProps {
  open: boolean;
  question: string;
  yourPartLabel: string;
  expectedLabel: string;
  notYetLabel: string;
  yesLabel: string;
  onYes: () => void;
  onNotYet: () => void;
}

export const AlignmentGate: React.FC<AlignmentGateProps> = ({
  open,
  question,
  yourPartLabel,
  expectedLabel,
  notYetLabel,
  yesLabel,
  onYes,
  onNotYet,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={question}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-editorial">
        <h3 className="text-lg font-black text-ink">{question}</h3>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border-2 border-sand bg-ivory p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">{yourPartLabel}</p>
            {/* the 3D-view thumbnail is rendered by the caller via children */}
          </div>
          <div className="rounded-2xl border-2 border-dashed border-sand bg-ivory p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">{expectedLabel}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onNotYet}
            className="rounded-2xl border-2 border-sand bg-white px-4 py-3.5 text-sm font-black text-ink transition hover:bg-oat"
          >
            {notYetLabel}
          </button>
          <button
            type="button"
            onClick={onYes}
            className="rounded-2xl bg-go px-4 py-3.5 text-sm font-black text-white shadow-pill transition hover:opacity-90"
          >
            {yesLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * The completion / evidence screen (page 9): object fixed, money saved,
 * filament used, minutes printed. Calm confirmation — no confetti.
 */
interface CompletionScreenProps {
  open: boolean;
  title: string;
  subtitle: string;
  savedMyr: number;
  printMinutes: number;
  filamentGrams: number;
  savedLabel: string;
  printTimeLabel: string;
  filamentLabel: string;
  reviewLabel: string;
  onReview: () => void;
}

export const CompletionScreen: React.FC<CompletionScreenProps> = ({
  open,
  title,
  subtitle,
  savedMyr,
  printMinutes,
  filamentGrams,
  savedLabel,
  printTimeLabel,
  filamentLabel,
  reviewLabel,
  onReview,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ivory p-4">
      <div className="w-full max-w-md text-center">
        <h2 className="text-2xl font-black text-ink">{title}</h2>
        <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>
        <div className="mx-auto mt-6 flex h-20 w-20 items-center justify-center rounded-full bg-go shadow-editorial">
          <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="white" strokeWidth={3}>
            <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3 rounded-3xl bg-white p-4 shadow-editorial">
          <div>
            <p className="text-xl font-black text-go">RM {savedMyr.toFixed(2)}</p>
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">{savedLabel}</p>
          </div>
          <div>
            <p className="text-xl font-black text-go">{printMinutes}m</p>
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">{printTimeLabel}</p>
          </div>
          <div>
            <p className="text-xl font-black text-go">{filamentGrams}g</p>
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">{filamentLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onReview}
          className="mt-6 w-full rounded-2xl border-2 border-sand bg-white px-6 py-4 text-sm font-black text-ink transition hover:bg-oat"
        >
          {reviewLabel}
        </button>
      </div>
    </div>
  );
};
