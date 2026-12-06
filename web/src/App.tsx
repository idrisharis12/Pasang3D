import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Clock, Cpu, Film, Globe, Package, Play, Printer, Square, Sun } from "lucide-react";
import { SEEDED_REPAIRS, matchRepairOffline } from "./data/repairs";
import type { AnalyzeRepairResponse, LanguageCode, RepairSession } from "./types/repair";
import { ExplodedViewer } from "./components/ExplodedViewer";
import { RepairScanner } from "./components/RepairScanner";
import { StepTimeline } from "./components/StepTimeline";
import { PrintableFixCard } from "./components/PrintableFixCard";
import { ManualStudio } from "./components/ManualStudio";
import { createManualVideoRecorder, type ManualVideoRecorder } from "./lib/manualVideoRecorder";
import { AlignmentGate, CompletionScreen } from "./components/PartBadge";
import { UI_COPY, type StudioIntent } from "./lib/i18n";

type AppPage = "start" | "studio";

function isAssemblyCase(session: RepairSession): boolean {
  return session.id.includes("billy") || session.category.toLowerCase().includes("manual");
}

function resolveInitialState(): {
  page: AppPage;
  session: RepairSession;
  intent: StudioIntent;
  stepIndex: number;
  partId: string;
  explodePct: number;
} {
  const params = new URLSearchParams(window.location.search);
  const partParam = params.get("part")?.trim();
  const caseParam = params.get("case")?.trim();

  if (partParam) {
    const matched = SEEDED_REPAIRS.find(
      (s) => s.printableFix.partId === partParam || s.parts.some((p) => p.partId === partParam)
    );
    if (matched) {
      const stepIdx = Math.max(
        0,
        matched.steps.findIndex((st) => st.targetPartId === partParam)
      );
      return {
        page: "studio",
        session: matched,
        intent: isAssemblyCase(matched) ? "assembly" : "repair",
        stepIndex: stepIdx,
        partId: partParam,
        explodePct: matched.steps[stepIdx]?.recommendedExplodePct ?? 0.85,
      };
    }
  }

  if (caseParam) {
    const matched = SEEDED_REPAIRS.find((s) => s.id === caseParam);
    if (matched) {
      return {
        page: "studio",
        session: matched,
        intent: isAssemblyCase(matched) ? "assembly" : "repair",
        stepIndex: 0,
        partId: matched.steps[0]?.targetPartId ?? matched.parts[0]?.partId ?? "",
        explodePct: matched.steps[0]?.recommendedExplodePct ?? 0.35,
      };
    }
  }

  const fallback = SEEDED_REPAIRS[0];
  return {
    page: "start",
    session: fallback,
    intent: "assembly",
    stepIndex: 0,
    partId: fallback.steps[0]?.targetPartId ?? fallback.parts[0]?.partId ?? "",
    explodePct: fallback.steps[0]?.recommendedExplodePct ?? 0.35,
  };
}

export default function App() {
  const initial = useRef(resolveInitialState()).current;
  const [page, setPage] = useState<AppPage>(initial.page);
  const [sessions, setSessions] = useState<RepairSession[]>(SEEDED_REPAIRS);
  const [activeSession, setActiveSession] = useState<RepairSession>(initial.session);
  const [intent, setIntent] = useState<StudioIntent>(initial.intent);
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [activeStepIndex, setActiveStepIndex] = useState<number>(initial.stepIndex);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [explodePct, setExplodePct] = useState<number>(initial.explodePct);
  const [activePartId, setActivePartId] = useState<string>(initial.partId);
  const [useLiveBackend, setUseLiveBackend] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [lastTelemetry, setLastTelemetry] = useState<string | null>("Instant Cache · <5ms");
  const [stlStatus, setStlStatus] = useState<string | null>(null);
  const [hasDownloadedStl, setHasDownloadedStl] = useState<boolean>(false);
  // Auto-play the 3D manual like a video + .webm recording (combined feature)
  const [isPlayingManual, setIsPlayingManual] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [videoStatus, setVideoStatus] = useState<string | null>(null);
  const canvasGetterRef = useRef<(() => HTMLCanvasElement | null) | null>(null);
  const recorderRef = useRef<ManualVideoRecorder | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState<boolean>(false);
  const [mobileStudioTab, setMobileStudioTab] = useState<"parts" | "print">("parts");
  const [useHi3dMesh, setUseHi3dMesh] = useState<boolean>(true);
  // Hani's interface pack: alignment gate + completion + Besar & Jelas
  const [gateOpen, setGateOpen] = useState(false);
  const [completionOpen, setCompletionOpen] = useState(false);
  const [besarJelas, setBesarJelas] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  // Built-in APU Saturday A/B User-Test Stopwatch for Hani (#19) Measured Results
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const stlExporterRef = useRef<((partId: string, filename: string) => boolean) | null>(null);
  const copy = UI_COPY[language];

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((s) => +(s + 0.1).toFixed(1)), 100);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutsideClick);
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, [langMenuOpen]);

  // Hydrate from Python backend if running locally
  useEffect(() => {
    fetch("/api/repairs")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.sessions?.length) {
          setSessions(data.sessions);
        }
      })
      .catch(() => {
        // Offline static mode works seamlessly via SEEDED_REPAIRS
      });
  }, []);

  const openSessionInStudio = useCallback((session: RepairSession) => {
    setActiveSession(session);
    setIntent(isAssemblyCase(session) ? "assembly" : "repair");
    setActiveStepIndex(0);
    setCompletedSteps([]);
    setExplodePct(session.steps[0]?.recommendedExplodePct ?? 0.35);
    setActivePartId(session.steps[0]?.targetPartId ?? session.parts[0]?.partId ?? "");
    setStlStatus(null);
    setHasDownloadedStl(false);
    setPage("studio");
  }, []);

  const handleIntentChange = useCallback((nextIntent: StudioIntent) => {
    setIntent(nextIntent);
  }, []);

  const handleSelectStep = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(activeSession.steps.length - 1, idx));
      const step = activeSession.steps[clamped];
      if (!step) return;
      setActiveStepIndex(clamped);
      setActivePartId(step.targetPartId);
      setExplodePct(step.recommendedExplodePct);
    },
    [activeSession.steps]
  );

  const handleUndoStep = useCallback(() => {
    if (activeStepIndex <= 0) return;
    const prevIdx = activeStepIndex - 1;
    const currentStepNum = activeSession.steps[activeStepIndex]?.stepNumber;
    if (currentStepNum !== undefined) {
      setCompletedSteps((prev) => prev.filter((n) => n !== currentStepNum));
    }
    handleSelectStep(prevIdx);
  }, [activeSession.steps, activeStepIndex, handleSelectStep]);

  const handleDoStep = useCallback(() => {
    // "Before You Screw" gate: confirm orientation before the final (irreversible) snap
    if (activeStepIndex === activeSession.steps.length - 1 && !gateOpen) {
      setGateOpen(true);
      return;
    }
    if (activeStepIndex >= activeSession.steps.length - 1 && gateOpen) {
      setCompletionOpen(true);
      setGateOpen(false);
      return;
    }
    if (activeStepIndex >= activeSession.steps.length - 1) return;
    const currentStepNum = activeSession.steps[activeStepIndex]?.stepNumber;
    if (currentStepNum !== undefined) {
      setCompletedSteps((prev) => (prev.includes(currentStepNum) ? prev : [...prev, currentStepNum]));
    }
    handleSelectStep(activeStepIndex + 1);
  }, [activeSession.steps, activeStepIndex, handleSelectStep, gateOpen]);

  // Auto-play engine: advances every step like a 3D manual video (combined feature)
  useEffect(() => {
    if (page !== "studio" || !isPlayingManual) return;
    const totalSteps = activeSession.steps.length;
    const id = window.setInterval(() => {
      setActiveStepIndex((idx) => {
        const next = idx + 1 >= totalSteps ? 0 : idx + 1;
        const step = activeSession.steps[next];
        if (step) {
          setActivePartId(step.targetPartId);
          setExplodePct(step.recommendedExplodePct);
        }
        return next;
      });
    }, 2600);
    return () => window.clearInterval(id);
  }, [page, isPlayingManual, activeSession.steps]);

  const handleTogglePlay = useCallback(() => {
    setIsPlayingManual((p) => !p);
  }, []);

  const handleRegisterCanvasGetter = useCallback(
    (getCanvas: () => HTMLCanvasElement | null) => {
      canvasGetterRef.current = getCanvas;
      recorderRef.current = null; // re-bind recorder to the new canvas
    },
    []
  );

  const handleToggleRecord = useCallback(() => {
    if (!canvasGetterRef.current) return;
    if (!recorderRef.current) {
      recorderRef.current = createManualVideoRecorder(
        () => canvasGetterRef.current?.() ?? null,
        (filename) => {
          setVideoStatus(`${copy.videoExported}: ${filename}`);
          setIsRecording(false);
        },
        () => setVideoStatus(copy.videoUnsupported),
        activeSession.id
      );
    }
    if (isRecording) {
      recorderRef.current.stop();
    } else {
      const ok = recorderRef.current.start();
      if (ok) {
        setIsRecording(true);
        setVideoStatus(null);
        if (!isPlayingManual) handleTogglePlay();
      }
    }
  }, [isRecording, isPlayingManual, handleTogglePlay, activeSession.id, copy.videoExported, copy.videoUnsupported]);

  const handleManualExtracted = useCallback(
    () => {
      // Extraction done -> open the 3D manual in the studio (BILLY model until ALEX ships)
      const billy = sessions.find((s) => s.id === "ikea-billy-bookcase");
      if (billy) openSessionInStudio(billy);
      setIsPlayingManual(true);
    },
    [sessions, openSessionInStudio]
  );

  // Keyboard ArrowLeft (Undo) / ArrowRight (Do) navigation in Studio
  useEffect(() => {
    if (page !== "studio") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        handleDoStep();
      } else if (e.key === "ArrowLeft") {
        handleUndoStep();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [page, handleDoStep, handleUndoStep]);

  const handleSelectPartFrom3D = useCallback(
    (partId: string) => {
      setActivePartId(partId);
      const stepIdx = activeSession.steps.findIndex((s) => s.targetPartId === partId);
      if (stepIdx >= 0) {
        setActiveStepIndex(stepIdx);
      }
    },
    [activeSession.steps]
  );

  const handleAnalyze = async ({
    query,
    errorCode,
    imageName,
    imageBase64,
    intent: reqIntent,
  }: {
    query: string;
    errorCode: string;
    imageName: string;
    imageBase64?: string;
    intent?: StudioIntent;
  }) => {
    setIsAnalyzing(true);
    const t0 = performance.now();
    const effectiveIntent = reqIntent ?? intent;
    const effectiveQuery =
      !query.trim() && !errorCode.trim() && effectiveIntent === "assembly"
        ? "ikea billy bookcase"
        : query;

    try {
      if (useLiveBackend) {
        const res = await fetch("/api/analyze-repair", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: effectiveQuery,
            errorCode,
            imageName,
            imageBase64,
            liveApi: true,
          }),
        });
        if (res.ok) {
          const data: AnalyzeRepairResponse = await res.json();
          openSessionInStudio(data.session);
          setLastTelemetry(`${data.matchedBy} · ${data.latencyMs}ms`);
          return;
        }
      }
      const matched = matchRepairOffline(`${effectiveQuery} ${imageName}`, errorCode);
      openSessionInStudio(matched);
      setLastTelemetry(`Instant Cache · ${Math.max(1, Math.round(performance.now() - t0))}ms`);
    } catch {
      const matched = matchRepairOffline(`${effectiveQuery} ${imageName}`, errorCode);
      openSessionInStudio(matched);
      setLastTelemetry("Offline Fallback · <5ms");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRegisterStlExporter = useCallback(
    (fn: (partId: string, filename: string) => boolean) => {
      stlExporterRef.current = fn;
    },
    []
  );

  const handleDownloadSTL = () => {
    const targetId = activeSession.printableFix.partId;
    const filename = `${activeSession.id}-${targetId}.stl`;
    const ok = stlExporterRef.current?.(targetId, filename);
    if (ok) {
      setHasDownloadedStl(true);
      setStlStatus(`Exported binary ${filename} — ready for OrcaSlicer / Bambu Studio.`);
    } else {
      setStlStatus("3D part mesh not ready yet; wait a second and retry.");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-ink">
      <header className="sticky top-0 z-30 border-b border-sand/80 bg-ivory/95 px-3.5 py-2.5 backdrop-blur sm:px-5 sm:py-3.5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
            {page === "studio" && (
              <button
                type="button"
                onClick={() => setPage("start")}
                aria-label={copy.backToScanBtn}
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-sand bg-white px-2.5 text-xs font-bold text-ink shadow-sm transition hover:bg-oat sm:px-3"
              >
                <ArrowLeft className="h-4 w-4 text-sage-dark" />
                <span className="hidden sm:inline">{copy.backToScanBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPage("start")}
              className="flex items-center gap-2.5 text-left"
            >
              <img
                src="assets/logo-512.png"
                alt="Pasang3D logo"
                className="h-9 w-9 rounded-2xl object-cover shadow-pill sm:h-10 sm:w-10"
              />
              <h1 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">Pasang3D</h1>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop Quick-Launch & Telemetry Pills (hidden on phone to keep single-row native header) */}
            {sessions.some((s) => s.id === "ikea-billy-bookcase") && (
              <button
                type="button"
                onClick={() => {
                  const billy = sessions.find((s) => s.id === "ikea-billy-bookcase");
                  if (billy) openSessionInStudio(billy);
                }}
                className={`hidden md:inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-bold transition ${
                  page === "studio" && activeSession.id === "ikea-billy-bookcase"
                    ? "bg-sage text-white shadow-pill"
                    : "border border-sand bg-white text-ink hover:bg-oat"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                {copy.billyQuickLaunch}
              </button>
            )}

            {/* 3D Manual Video: auto-play + .webm recording (desktop/tablet) */}
            {page === "studio" && (
              <>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className={`hidden md:inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-bold transition ${
                    isPlayingManual ? "bg-clay text-white shadow-pill" : "border border-sand bg-white text-ink hover:bg-oat"
                  }`}
                >
                  {isPlayingManual ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlayingManual ? copy.pauseManualCta : copy.playManualCta}
                </button>
                <button
                  type="button"
                  onClick={handleToggleRecord}
                  className={`hidden md:inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-bold transition ${
                    isRecording ? "bg-red-600 text-white shadow-pill" : "border border-sand bg-white text-ink hover:bg-oat"
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  {isRecording ? copy.recordStop : copy.recordStart}
                </button>
                {isRecording && (
                  <span className="hidden md:inline-flex animate-pulse rounded-full bg-red-600/15 px-2.5 py-1 font-mono text-[10px] font-black text-red-700">
                    ● {copy.recordingBadge}
                  </span>
                )}
                {videoStatus && (
                  <span className="hidden md:inline-flex max-w-[220px] truncate rounded-full bg-sage-light px-2.5 py-1 text-[10px] font-semibold text-sage-dark">
                    {videoStatus}
                  </span>
                )}
              </>
            )}

            {/* APU Saturday User-Test Stopwatch (desktop/tablet) */}
            <div className="hidden md:flex items-center gap-1.5 rounded-2xl border border-sand bg-white px-3 py-1 text-xs">
              <Clock className="h-3.5 w-3.5 text-sage" />
              <span className="font-mono font-bold text-ink">{elapsedSec.toFixed(1)}s</span>
              <button
                type="button"
                onClick={() => {
                  if (timerRunning) {
                    setTimerRunning(false);
                  } else {
                    setElapsedSec(0);
                    setTimerRunning(true);
                  }
                }}
                className="rounded-xl bg-sage px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-sage-dark"
              >
                {timerRunning ? <Square className="inline h-2.5 w-2.5" /> : <Play className="inline h-2.5 w-2.5" />}{" "}
                {timerRunning ? copy.apuTestStop : copy.apuTestStart}
              </button>
            </div>

            {/* Dual-Track Demo Switch (desktop/tablet) */}
            <button
              type="button"
              onClick={() => setUseLiveBackend((v) => !v)}
              className={`hidden md:inline-flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-semibold transition ${
                useLiveBackend
                  ? "bg-clay-light text-clay-dark ring-1 ring-clay/35"
                  : "bg-sage-light text-sage-dark ring-1 ring-sage/30"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              {useLiveBackend ? copy.liveBackend : copy.instantCache}
            </button>

            {/* Top-Right Language Switcher — Earth Icon Only */}
            {/* Besar & Jelas (Big & Clear) mode: one tap on the header sun */}
            <button
              type="button"
              onClick={() => {
                setBesarJelas((v) => {
                  document.documentElement.classList.toggle("besar-jelas", !v);
                  return !v;
                });
              }}
              aria-pressed={besarJelas}
              aria-label="Besar & Jelas mode"
              title="Besar & Jelas (Big & Clear) mode"
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                besarJelas
                  ? "border-warn bg-warn text-white shadow-pill"
                  : "border-sand bg-oat text-ink hover:border-warn hover:bg-white"
              }`}
            >
              <Sun className="h-4 w-4" />
            </button>

            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-label="Change language"
                aria-expanded={langMenuOpen}
                title={`Language: ${language === "ms" ? "BM" : language === "zh" ? "中文" : "EN"}`}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  langMenuOpen
                    ? "border-sage bg-sage text-white shadow-pill"
                    : "border-sand bg-oat text-ink hover:border-sage hover:bg-white"
                }`}
              >
                <Globe className="h-4 w-4" />
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 mt-2 w-40 overflow-hidden rounded-2xl border border-sand bg-white p-1.5 shadow-xl">
                  {(
                    [
                      { code: "en", label: "English", short: "EN" },
                      { code: "ms", label: "Bahasa Melayu", short: "BM" },
                      { code: "zh", label: "中文", short: "中文" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        setLanguage(item.code);
                        setLangMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                        language === item.code
                          ? "bg-sage text-white"
                          : "text-ink hover:bg-oat"
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[10px] opacity-85">{item.short}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* PAGE 1: Dedicated Starting Hub — TnG-Style Scan + QR + Mode Selector */}
      {page === "start" ? (
        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 sm:px-5 sm:py-7">
          <RepairScanner
            sessions={sessions}
            activeSessionId={activeSession.id}
            language={language}
            intent={intent}
            onIntentChange={handleIntentChange}
            onSelectSession={openSessionInStudio}
            onAnalyze={handleAnalyze}
            isAnalyzing={isAnalyzing}
            lastTelemetry={lastTelemetry}
          />
          <div className="mt-5">
            <ManualStudio
              language={language}
              onManualExtracted={handleManualExtracted}
              onUploadError={(msg) => setLastTelemetry(msg)}
            />
          </div>
        </main>
      ) : (
        /* PAGE 2: Clean Mobile-First 3D Interactive Studio */
        <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-3.5 p-3.5 sm:gap-5 sm:p-5 lg:grid-cols-12">
            <div className="flex flex-col gap-3 sm:gap-4 lg:col-span-8">
              <div className="rounded-2xl border border-sand/80 bg-white px-4 py-3 shadow-editorial sm:rounded-3xl sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="truncate text-base font-extrabold text-ink">
                    {activeSession.applianceName}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    {activeSession.splitGlbUrl && (
                      <button
                        type="button"
                        onClick={() => setUseHi3dMesh((v) => !v)}
                        className="rounded-full border border-sand bg-oat px-3 py-1 text-[11px] font-bold text-ink transition hover:bg-sage hover:text-white"
                      >
                        {useHi3dMesh ? "Hi3D Real 3D" : "Simple 3D"}
                      </button>
                    )}
                    {activeSession.hi3dModelPageUrl && (
                      <a
                        href={activeSession.hi3dModelPageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full bg-sage-light px-2.5 py-1 text-[10px] font-bold text-sage-dark ring-1 ring-sage/25 hover:bg-sage hover:text-white"
                      >
                        Hi3D ↗
                      </a>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex-1">
                <ExplodedViewer
                  session={activeSession}
                  language={language}
                  useHi3dMesh={useHi3dMesh}
                  currentStepNumber={activeSession.steps[activeStepIndex]?.stepNumber ?? 1}
                  totalSteps={activeSession.steps.length}
                  canUndoStep={activeStepIndex > 0}
                  canDoStep={activeStepIndex < activeSession.steps.length - 1}
                  onUndoStep={handleUndoStep}
                  onDoStep={handleDoStep}
                  explodePct={explodePct}
                  onExplodePctChange={setExplodePct}
                  activePartId={activePartId}
                  onRegisterStlExporter={handleRegisterStlExporter}
                  onRegisterCanvasGetter={handleRegisterCanvasGetter}
                />
              </div>
            </div>

            {/* Mobile Section Switcher (Parts vs 3D Print .STL) */}
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sand bg-oat p-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileStudioTab("parts")}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                  mobileStudioTab === "parts"
                    ? "bg-sage text-white shadow-pill"
                    : "text-ink hover:bg-white/70"
                }`}
              >
                <Package className="h-4 w-4" />
                Parts ({activeSession.parts.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileStudioTab("print")}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                  mobileStudioTab === "print"
                    ? "bg-clay text-white shadow-pill"
                    : "text-ink hover:bg-white/70"
                }`}
              >
                <Printer className="h-4 w-4" />
                3D Print (.STL)
              </button>
            </div>

            <div className="flex flex-col gap-5 lg:col-span-4">
              <div className={mobileStudioTab === "parts" ? "block" : "hidden lg:block"}>
                <StepTimeline
                  parts={activeSession.parts}
                  steps={activeSession.steps}
                  activeStepIndex={activeStepIndex}
                  activePartId={activePartId}
                  completedSteps={completedSteps}
                  language={language}
                  onSelectPart={handleSelectPartFrom3D}
                />
              </div>
              <div className={mobileStudioTab === "print" ? "block" : "hidden lg:block"}>
                <PrintableFixCard
                  fix={activeSession.printableFix}
                  applianceName={activeSession.applianceName}
                  language={language}
                  onDownloadSTL={handleDownloadSTL}
                  stlDownloadStatus={stlStatus}
                />
              </div>
            </div>
          </main>
      )}

      {/* Final check before marking assembly / repair complete */}
      <AlignmentGate
        open={gateOpen}
        question={
          activeSession.id === "ikea-billy-bookcase"
            ? language === "ms"
              ? "Adakah semua rak duduk rata di atas pin?"
              : language === "zh"
                ? "所有层板都稳固平放在支撑销上了吗？"
                : "Are all shelves sitting flat on the pins?"
            : language === "ms"
              ? "Adakah bahagian ini rapat dan kemas?"
              : language === "zh"
                ? "零件是否已完全对齐贴合？"
                : "Is the part lined up and sitting flat?"
        }
        yourPartLabel={language === "ms" ? "Bahagian Anda" : language === "zh" ? "你的零件" : "Your Part"}
        expectedLabel={language === "ms" ? "Dijangka" : language === "zh" ? "预期方向" : "Expected"}
        notYetLabel={language === "ms" ? "Belum Lagi" : language === "zh" ? "还没有" : "Not yet"}
        yesLabel={language === "ms" ? "Ya, Siap!" : language === "zh" ? "是，已完成！" : "Yes, All Done!"}
        onYes={() => {
          setGateOpen(false);
          handleDoStep();
        }}
        onNotYet={() => {
          setGateOpen(false);
        }}
      />

      {/* Completion Stamp + Congrats Audio (shows 3D print savings ONLY if user downloaded .STL) */}
      <CompletionScreen
        open={completionOpen}
        language={language}
        showPrintSavings={hasDownloadedStl}
        title={
          language === "ms"
            ? "Tahniah! Sudah Siap!"
            : language === "zh"
              ? "恭喜你！全部完成了！"
              : "Congratulations!"
        }
        subtitle={
          language === "ms"
            ? `Anda berjaya menyiapkan ${activeSession.applianceName}!`
            : language === "zh"
              ? `你已顺利完成 ${activeSession.applianceName}！`
              : `You completed ${activeSession.applianceName} — great job!`
        }
        savedMyr={Math.max(0, activeSession.printableFix.oemReplacementMyr - activeSession.printableFix.estimatedCostMyr)}
        printMinutes={activeSession.printableFix.printMinutes}
        filamentGrams={activeSession.printableFix.filamentGrams}
        savedLabel={language === "ms" ? "JIMAT" : language === "zh" ? "省下" : "SAVED"}
        printTimeLabel={language === "ms" ? "MASA CETAK" : language === "zh" ? "打印时间" : "PRINT TIME"}
        filamentLabel="PLA+"
        reviewLabel={language === "ms" ? "Semak Semula Langkah" : language === "zh" ? "回顾步骤" : "Review steps"}
        onReview={() => setCompletionOpen(false)}
      />
    </div>
  );
}
