import React, { useCallback, useEffect } from "react";
import { Volume2 } from "lucide-react";
import type { LanguageCode } from "../types/repair";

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-3xl border border-sand bg-white p-6 shadow-editorial">
        <h3 className="text-center text-lg font-black text-ink">{question}</h3>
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
            className="rounded-2xl bg-sage px-4 py-3.5 text-sm font-black text-white shadow-pill transition hover:bg-sage-dark"
          >
            {yesLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Play a warm, cheerful chime fanfare + spoken "Congratulations!" voice in EN / BM / 中文.
 * Works 100% offline using Web Audio API + Web Speech API.
 */
function playCongratsCelebration(language: LanguageCode) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      const now = ctx.currentTime;
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.11 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.45);
      });
      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, 1500);
    }
  } catch {
    // Ignore audio context block on restricted browsers
  }

  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const text =
        language === "ms"
          ? "Tahniah! Pemasangan anda sudah siap!"
          : language === "zh"
            ? "恭喜你！组装已经全部完成了！"
            : "Congratulations! You completed the assembly!";
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = language === "ms" ? "ms-MY" : language === "zh" ? "zh-CN" : "en-US";
      utter.rate = 0.96;
      utter.pitch = 1.06;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Ignore speech synthesis failures
  }
}

/**
 * The completion screen: Stamp of Completion + Congratulations voice/chime audio.
 * Only displays 3D-print savings if the user actually downloaded an .STL file.
 */
interface CompletionScreenProps {
  open: boolean;
  language: LanguageCode;
  showPrintSavings: boolean;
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
  language,
  showPrintSavings,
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
  const replayCongrats = useCallback(() => {
    playCongratsCelebration(language);
  }, [language]);

  useEffect(() => {
    if (!open) return;
    playCongratsCelebration(language);
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // no-op
      }
    };
  }, [open, language]);

  if (!open) return null;

  const stampMain =
    language === "ms" ? "SIAP!" : language === "zh" ? "已完成!" : "COMPLETED";
  const stampSub =
    language === "ms"
      ? "DISAHKAN PASANG3D"
      : language === "zh"
        ? "PASANG3D 组装认证"
        : "PASANG3D VERIFIED";
  const replayLabel =
    language === "ms"
      ? "Main Semula Ucapan Tahniah"
      : language === "zh"
        ? "重播恭喜语音"
        : "Replay Congrats Audio";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ivory/95 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-sand bg-white p-7 text-center shadow-editorial">
        <h2 className="text-2xl font-black tracking-tight text-ink">{title}</h2>
        <p className="mt-1.5 text-sm font-medium text-taupe-dark">{subtitle}</p>

        {/* Official Circular Stamp of Completion */}
        <div className="mx-auto my-6 flex h-40 w-40 -rotate-6 flex-col items-center justify-center rounded-full border-[5px] border-double border-sage bg-sage-light/70 p-3 shadow-lg ring-4 ring-sage/15">
          <span className="text-[9px] font-black uppercase tracking-[0.18em] text-sage-dark">
            {stampSub}
          </span>
          <div className="my-1.5 flex h-12 w-12 items-center justify-center rounded-full bg-sage text-white shadow-sm">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="white" strokeWidth={3.2}>
              <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-base font-black tracking-widest text-sage-dark">{stampMain}</span>
        </div>

        {/* Replay Congrats Audio Button */}
        <button
          type="button"
          onClick={replayCongrats}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-sage/35 bg-sage-light px-4 py-2 text-xs font-extrabold text-sage-dark transition hover:bg-sage hover:text-white"
        >
          <Volume2 className="h-4 w-4" />
          {replayLabel}
        </button>

        {/* Show RM Savings / Print Time ONLY if user downloaded the 3D print (.STL) */}
        {showPrintSavings && (
          <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl border border-sand/80 bg-ivory p-4">
            <div>
              <p className="text-xl font-black text-sage-dark">RM {savedMyr.toFixed(2)}</p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-taupe-dark">{savedLabel}</p>
            </div>
            <div>
              <p className="text-xl font-black text-sage-dark">{printMinutes}m</p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-taupe-dark">{printTimeLabel}</p>
            </div>
            <div>
              <p className="text-xl font-black text-sage-dark">{filamentGrams}g</p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-taupe-dark">{filamentLabel}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onReview}
          className="mt-6 w-full rounded-2xl border-2 border-sand bg-white px-6 py-3.5 text-sm font-black text-ink transition hover:bg-oat"
        >
          {reviewLabel}
        </button>
      </div>
    </div>
  );
};
