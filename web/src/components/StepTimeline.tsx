import React, { useState } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronUp, Package } from "lucide-react";
import type { ExplodedPart, LanguageCode, RepairStep } from "../types/repair";
import { PartBadge, badgeFor } from "./PartBadge";

interface StepTimelineProps {
  parts: ExplodedPart[];
  steps: RepairStep[];
  activeStepIndex: number;
  activePartId: string;
  completedSteps: number[];
  language: LanguageCode;
  onSelectPart: (partId: string) => void;
}

export const StepTimeline: React.FC<StepTimelineProps> = ({
  parts,
  steps,
  activeStepIndex,
  activePartId,
  completedSteps,
  language,
  onSelectPart,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const currentStep = steps[activeStepIndex];
  const currentPart = parts.find((p) => p.partId === activePartId) ?? parts[0];

  const heading =
    language === "ms"
      ? "Komponen Untuk Dipasang"
      : language === "zh"
      ? "组装所需部件清单"
      : "Items Used to Assemble";

  const activeNowLabel =
    language === "ms"
      ? "SEDANG DIPASANG"
      : language === "zh"
      ? "当前安装部件"
      : "ASSEMBLING NOW";

  const tapHint =
    language === "ms"
      ? isExpanded
        ? "Tutup senarai"
        : "Ketik untuk lihat semua komponen"
      : language === "zh"
      ? isExpanded
        ? "收起列表"
        : "点击查看所有组装部件"
      : isExpanded
      ? "Hide list"
      : "Tap to view all items";

  return (
    <section className="flex flex-col rounded-3xl border border-sand/80 bg-oat/75 p-4 shadow-editorial sm:p-5">
      {/* Collapsible Trigger — Hidden by Default Until Clicked */}
      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        aria-expanded={isExpanded}
        className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-sand bg-white px-4 py-3 text-left shadow-sm transition hover:border-sage hover:bg-ivory"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage-light text-sage-dark ring-1 ring-sage/25">
            <Package className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-extrabold text-ink">{heading}</span>
              <span className="shrink-0 rounded-full bg-oat px-2 py-0.5 font-mono text-[10px] font-bold text-ink">
                {parts.length}
              </span>
            </div>
            <p className="truncate text-[11px] font-semibold text-taupe-dark">
              {currentPart ? `${currentPart.label[language]} · ${tapHint}` : tapHint}
            </p>
          </div>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-oat text-ink">
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {/* Expandable Body — Only Visible When User Clicks */}
      {isExpanded && (
        <div className="mt-3 space-y-3">
          {currentPart && (
            <div className="rounded-2xl border-2 border-sage bg-white p-3.5 shadow-pill">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sage-dark">
                  {activeNowLabel}
                </span>
                {currentStep?.hardwareCallout && (
                  <span className="rounded-lg bg-oat px-2 py-0.5 font-mono text-[10px] font-bold text-ink">
                    {currentStep.hardwareCallout}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2.5">
                {(() => {
                  const activeIdx = Math.max(0, parts.findIndex((p) => p.partId === currentPart.partId));
                  const b = badgeFor(activeIdx);
                  return <PartBadge shape={b.shape} color={b.color} number={b.number} size={28} />;
                })()}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-ink">{currentPart.label[language]}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-bold text-taupe-dark">
                    {currentPart.quantity && <span>Qty: {currentPart.quantity}</span>}
                    {currentPart.partCode && <span>· Code: {currentPart.partCode}</span>}
                    <span className="uppercase text-sage-dark">· {currentPart.jointType} joint</span>
                  </div>
                </div>
              </div>
              {currentStep?.warningBadge && (
                <div className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-clay px-3 py-2 text-[11px] font-semibold text-white">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ivory" />
                  <span>{currentStep.warningBadge[language]}</span>
                </div>
              )}
            </div>
          )}

          <div className="max-h-[380px] space-y-2 overflow-y-auto pr-0.5">
            {parts.map((part, idx) => {
              const isSelected = part.partId === activePartId;
              const stepNum = part.introducedAtStep ?? idx + 1;
              const isAssembled =
                completedSteps.includes(stepNum) ||
                (part.introducedAtStep !== undefined && part.introducedAtStep < (currentStep?.stepNumber ?? 1));

              return (
                <button
                  key={part.partId}
                  type="button"
                  onClick={() => onSelectPart(part.partId)}
                  className={`flex min-h-[50px] w-full items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                    isSelected
                      ? "border-sage bg-sage text-white shadow-pill"
                      : isAssembled
                      ? "border-sage/30 bg-sage-light/80 text-ink hover:bg-white"
                      : "border-sand/70 bg-white text-ink hover:border-sage hover:bg-ivory"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {(() => {
                      const b = badgeFor(idx);
                      return (
                        <span className={isSelected ? "opacity-100" : "opacity-90"}>
                          <PartBadge shape={b.shape} color={b.color} number={b.number} size={26} />
                        </span>
                      );
                    })()}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold">{part.label[language]}</div>
                      <div
                        className={`flex items-center gap-1.5 font-mono text-[10px] font-semibold ${
                          isSelected ? "text-white/85" : "text-taupe-dark"
                        }`}
                      >
                        {part.partCode && <span>{part.partCode}</span>}
                        <span className="uppercase">{part.jointType}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {part.quantity && (
                      <span
                        className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold ${
                          isSelected ? "bg-white/20 text-white" : "bg-oat text-ink"
                        }`}
                      >
                        {part.quantity}
                      </span>
                    )}
                    {isAssembled && !isSelected && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sage text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
