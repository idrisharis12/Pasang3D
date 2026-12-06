import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Flashlight,
  ImagePlus,
  Loader2,
  RotateCcw,
  ScanLine,
  Search,
  Send,
  Sparkles,
  SwitchCamera,
  Wrench,
  X,
} from "lucide-react";
import type { LanguageCode, RepairSession } from "../types/repair";
import { UI_COPY, type StudioIntent } from "../lib/i18n";
import { scanProductTitleFromDataUrl, scanProductTitleFromVideo } from "../lib/titleOcr";

interface RepairScannerProps {
  sessions: RepairSession[];
  activeSessionId: string;
  language: LanguageCode;
  intent: StudioIntent;
  onIntentChange: (intent: StudioIntent) => void;
  onSelectSession: (session: RepairSession) => void;
  onAnalyze: (payload: {
    query: string;
    errorCode: string;
    imageName: string;
    imageBase64?: string;
    intent?: StudioIntent;
  }) => Promise<void>;
  isAnalyzing: boolean;
  lastTelemetry: string | null;
}

export const RepairScanner: React.FC<RepairScannerProps> = ({
  sessions,
  activeSessionId,
  language,
  intent,
  onIntentChange,
  onSelectSession,
  onAnalyze,
  isAnalyzing,
  lastTelemetry,
}) => {
  const [query, setQuery] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [imageName, setImageName] = useState("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);

  // TnG-style live viewfinder + real-time product title OCR state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [isScanningTitle, setIsScanningTitle] = useState(false);
  const [scannedTitle, setScannedTitle] = useState<string | null>(null);
  const [matchedFromScan, setMatchedFromScan] = useState<RepairSession | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ocrBusyRef = useRef(false);

  const copy = UI_COPY[language];

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchOn(false);
  };

  // Start live camera automatically (falls back cleanly if preferred facingMode isn't available)
  const startCamera = (preferredFacing: "environment" | "user" = facingMode) => {
    stopCameraStream();
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(copy.cameraUnavailableFallback);
      return;
    }
    const attachStream = (stream: MediaStream) => {
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    };
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: preferredFacing } }, audio: false })
      .then(attachStream)
      .catch(() =>
        navigator.mediaDevices
          .getUserMedia({ video: true, audio: false })
          .then(attachStream)
          .catch(() => {
            setCameraActive(false);
            setCameraError(copy.cameraUnavailableFallback);
          })
      );
  };

  useEffect(() => {
    if (!imageBase64) {
      startCamera(facingMode);
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageBase64, facingMode]);

  // Real-time camera product title OCR (reads printed titles like BILLY, LACK, PANASONIC, KHIND)
  useEffect(() => {
    if (!cameraActive || imageBase64) return;
    let cancelled = false;

    const runLiveScan = async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || ocrBusyRef.current) return;
      ocrBusyRef.current = true;
      setIsScanningTitle(true);
      try {
        const res = await scanProductTitleFromVideo(video, sessions);
        if (cancelled) return;
        if (res.matchedSession) {
          setScannedTitle(res.detectedTitle ?? res.matchedSession.applianceName);
          setMatchedFromScan(res.matchedSession);
          setQuery((prev) => prev || res.detectedTitle || res.matchedSession!.applianceName);
        } else if (res.detectedTitle && !matchedFromScan) {
          setScannedTitle(res.detectedTitle);
        }
      } catch {
        // Ignore transient OCR frame errors
      } finally {
        ocrBusyRef.current = false;
        if (!cancelled) setIsScanningTitle(false);
      }
    };

    const timer = window.setInterval(() => {
      void runLiveScan();
    }, 2200);
    // Run first scan shortly after camera stabilizes
    const initialTimer = window.setTimeout(() => {
      void runLiveScan();
    }, 1100);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearTimeout(initialTimer);
    };
  }, [cameraActive, imageBase64, sessions, matchedFromScan]);

  const handleToggleTorch = async () => {
    const next = !torchOn;
    setTorchOn(next);
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (track && "applyConstraints" in track) {
      try {
        await track.applyConstraints({
          advanced: [{ torch: next } as MediaTrackConstraintSet],
        });
      } catch {
        // Desktop webcams don't expose hardware torch; visual studio fill light still toggles
      }
    }
  };

  const runPhotoTitleOcr = async (dataUrl: string) => {
    if (!dataUrl.startsWith("data:image/")) return;
    setIsScanningTitle(true);
    try {
      const res = await scanProductTitleFromDataUrl(dataUrl, sessions);
      if (res.matchedSession) {
        setScannedTitle(res.detectedTitle ?? res.matchedSession.applianceName);
        setMatchedFromScan(res.matchedSession);
        setQuery(res.detectedTitle ?? res.matchedSession.applianceName);
      } else if (res.detectedTitle) {
        setScannedTitle(res.detectedTitle);
        setQuery((prev) => prev || res.detectedTitle || "");
      }
    } catch {
      // Non-fatal: user can still submit manually
    } finally {
      setIsScanningTitle(false);
    }
  };

  const handleSnapFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      // Fallback: if no webcam stream is available, open Gallery picker
      fileInputRef.current?.click();
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    const snapName = intent === "assembly" ? "scan-manual.jpg" : "scan-broken-part.jpg";
    setImageName(snapName);
    setImageBase64(dataUrl);
    stopCameraStream();
    void runPhotoTitleOcr(dataUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageName(file.name);
    setScannedTitle(null);
    setMatchedFromScan(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageBase64(reader.result);
        stopCameraStream();
        void runPhotoTitleOcr(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearImage = () => {
    setImageName("");
    setImageBase64(undefined);
    setScannedTitle(null);
    setMatchedFromScan(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    stopCameraStream();
    if (matchedFromScan && !errorCode.trim()) {
      onSelectSession(matchedFromScan);
      return;
    }
    await onAnalyze({
      query: query.trim() || scannedTitle || "",
      errorCode,
      imageName,
      imageBase64,
      intent,
    });
  };

  const isAssemblySession = (s: RepairSession) =>
    s.id.includes("billy") || s.id.includes("ikea") || s.category.toLowerCase().includes("manual");

  const orderedSessions = [...sessions].sort((a, b) => {
    const aMatch = intent === "assembly" ? isAssemblySession(a) : !isAssemblySession(a);
    const bMatch = intent === "assembly" ? isAssemblySession(b) : !isAssemblySession(b);
    return Number(bMatch) - Number(aMatch);
  });

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:space-y-0">
      {/* Mobile-First Top Mode Switcher (shows right above TnG Scan on phones) */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sand bg-oat p-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => onIntentChange("repair")}
          aria-pressed={intent === "repair"}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            intent === "repair"
              ? "bg-clay text-white shadow-pill"
              : "text-ink hover:bg-white/70"
          }`}
        >
          <Wrench className="h-4 w-4" />
          <span className="truncate">{copy.intentRepairTitle}</span>
        </button>
        <button
          type="button"
          onClick={() => onIntentChange("assembly")}
          aria-pressed={intent === "assembly"}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            intent === "assembly"
              ? "bg-sage text-white shadow-pill"
              : "text-ink hover:bg-white/70"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span className="truncate">{copy.intentAssemblyTitle}</span>
        </button>
      </div>

      {/* LEFT: Touch 'n Go eWallet-Inspired Scan Frame */}
      <section className="overflow-hidden rounded-[28px] border border-sand bg-[#0E0F10] text-white shadow-2xl sm:rounded-[32px] lg:col-span-5">
        {/* TnG-Style Top Bar (Themed in Pasang3D Sage) */}
        <div className="flex items-center justify-between bg-gradient-to-r from-sage-dark via-sage to-sage-dark px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ScanLine className="h-4 w-4 text-ivory" />
            <span className="text-sm font-extrabold tracking-wide text-white">Scan</span>
          </div>
          <span className="rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-bold text-white/90">
            Photo / PDF
          </span>
        </div>

        {/* Dark Viewfinder Body */}
        <div className="relative flex min-h-[390px] flex-col items-center justify-between px-4 py-5 sm:min-h-[430px] sm:px-5 sm:py-6">
          {/* Live Camera Feed Background */}
          {!imageBase64 && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                cameraActive ? (torchOn ? "opacity-90 brightness-125" : "opacity-75") : "opacity-0"
              }`}
            />
          )}

          {/* Subtle Vignette Scrim over Camera */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-black/35 to-black/85" />

          {/* Top Prompt Label + Live Title OCR Status */}
          <div className="relative z-10 flex flex-col items-center gap-1.5 text-center">
            <p className="text-xs font-semibold tracking-wide text-white/95">
              {imageBase64
                ? imageName
                : language === "ms"
                  ? "Halakan kamera pada tajuk produk (cth. BILLY, LACK)"
                  : language === "zh"
                    ? "将镜头对准产品标题（如 BILLY、LACK、KHIND）"
                    : "Point camera at product title (e.g. BILLY, LACK, KHIND)"}
            </p>
            {isScanningTitle && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-bold text-[#B6E2C0] backdrop-blur">
                <Loader2 className="h-3 w-3 animate-spin" />
                {language === "ms"
                  ? "Membaca tajuk produk..."
                  : language === "zh"
                    ? "正在识别产品标题..."
                    : "Reading product title..."}
              </span>
            )}
          </div>

          {/* Center Square Reticle with 4 TnG Corner Brackets */}
          <div className="relative z-10 my-4 flex h-[216px] w-[216px] items-center justify-center">
            {/* 4 Corner Brackets */}
            <span className="pointer-events-none absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-4 border-t-4 border-[#8FB898]" />
            <span className="pointer-events-none absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-4 border-t-4 border-[#8FB898]" />
            <span className="pointer-events-none absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 border-[#8FB898]" />
            <span className="pointer-events-none absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-4 border-r-4 border-[#8FB898]" />

            {imageBase64 ? (
              <div className="relative h-[190px] w-[190px] overflow-hidden rounded-2xl border border-white/25 bg-black/50">
                {imageBase64.startsWith("data:image/") ? (
                  <img
                    src={imageBase64}
                    alt="Uploaded broken part preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center text-white">
                    <BookOpen className="h-8 w-8 text-[#8FB898]" />
                    <span className="text-xs font-bold">PDF Manual Ready</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleClearImage}
                  aria-label={copy.removePhotoAria}
                  className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white hover:bg-black"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="relative h-[196px] w-[196px] overflow-hidden rounded-xl">
                {/* Animated TnG Laser Scan Line */}
                <div className="animate-tng-scan h-0.5 w-full bg-gradient-to-r from-transparent via-[#8FB898] to-transparent shadow-[0_0_12px_#8FB898]" />
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
                    <Camera className="mb-2 h-7 w-7 text-white/60" />
                    <span className="text-[11px] leading-snug text-white/75">
                      {cameraError ? "Camera unavailable — use Gallery below" : "Starting camera..."}
                    </span>
                    {cameraError && (
                      <button
                        type="button"
                        onClick={() => startCamera()}
                        className="mt-2 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold text-white hover:bg-white/25"
                      >
                        Retry Camera
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live Detected Product Title Banner (1-Tap Launch Straight Into 3D Guide!) */}
          {(matchedFromScan || scannedTitle) && (
            <div className="relative z-10 mb-2 flex w-full items-center justify-between gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-950/85 px-3.5 py-2.5 text-left shadow-lg backdrop-blur">
              <div className="flex min-w-0 items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    {language === "ms"
                      ? "Tajuk Dikesan"
                      : language === "zh"
                        ? "已识别标题"
                        : "Title Scanned"}
                  </div>
                  <div className="truncate text-xs font-extrabold text-white">
                    {matchedFromScan ? matchedFromScan.applianceName : scannedTitle}
                  </div>
                </div>
              </div>
              {matchedFromScan && (
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    onSelectSession(matchedFromScan);
                  }}
                  className="shrink-0 rounded-full bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-ink transition hover:bg-emerald-400"
                >
                  {language === "ms" ? "Buka 3D →" : language === "zh" ? "打开 3D →" : "Open 3D →"}
                </button>
              )}
            </div>
          )}

          {/* Bottom Controls (Torch + Snap + Switch Camera + Full-Width "Scan From Gallery" / Submit) */}
          <div className="relative z-10 flex w-full flex-col items-center gap-3.5">
            {!imageBase64 && (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleToggleTorch}
                  aria-label="Toggle flashlight"
                  title="Flashlight"
                  className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                    torchOn
                      ? "border-[#8FB898] bg-[#8FB898] text-ink shadow-lg"
                      : "border-white/20 bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  <Flashlight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={handleSnapFrame}
                  aria-label={copy.cameraSnapBtn}
                  title={copy.cameraSnapBtn}
                  className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white/80 bg-sage text-white shadow-xl transition hover:scale-105 hover:bg-sage-dark"
                >
                  <Camera className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setFacingMode((f) => (f === "environment" ? "user" : "environment"))}
                  aria-label="Switch camera"
                  title="Switch camera"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
                >
                  <SwitchCamera className="h-5 w-5" />
                </button>
              </div>
            )}

            {imageBase64 ? (
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={handleClearImage}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-3 text-xs font-bold text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {copy.cameraRetakeBtn}
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleSubmit()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white shadow-lg transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isAnalyzing ? <Sparkles className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {isAnalyzing
                    ? copy.analyzing
                    : language === "ms"
                      ? "Hantar & Mula 3D"
                      : language === "zh"
                        ? "提交并打开 3D"
                        : "Submit & Start 3D"}
                </button>
              </div>
            ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-sage px-5 py-3 text-sm font-extrabold tracking-wide text-white shadow-lg transition hover:bg-sage-dark sm:text-xs"
            >
              <ImagePlus className="h-4 w-4" />
              Scan From Gallery
            </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              capture="environment"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        </div>
      </section>

      {/* RIGHT: Step 1 Mode Selector (Desktop) + Quick Search & Guides */}
      <section className="flex flex-col justify-between rounded-3xl border border-sand/80 bg-oat/75 p-4 shadow-editorial sm:p-5 lg:col-span-7">
        <div>
          <div className="mb-2.5 hidden items-center justify-between gap-2 lg:flex">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sage-dark">
              01 / {copy.intentPrompt}
            </span>
            {lastTelemetry && (
              <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-sage-dark ring-1 ring-sand">
                {lastTelemetry}
              </span>
            )}
          </div>

          <div className="hidden grid-cols-2 gap-2.5 lg:grid">
            <button
              type="button"
              onClick={() => onIntentChange("repair")}
              aria-pressed={intent === "repair"}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                intent === "repair"
                  ? "border-2 border-clay bg-white shadow-pill"
                  : "border-sand/80 bg-ivory/80 hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                    intent === "repair" ? "bg-clay text-white shadow-sm" : "bg-oat text-taupe-dark"
                  }`}
                >
                  <Wrench className="h-4 w-4" />
                </span>
                <span className="text-xs font-extrabold text-ink">{copy.intentRepairTitle}</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-taupe-dark">{copy.intentRepairDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => onIntentChange("assembly")}
              aria-pressed={intent === "assembly"}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                intent === "assembly"
                  ? "border-2 border-sage bg-white shadow-pill"
                  : "border-sand/80 bg-ivory/80 hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                    intent === "assembly" ? "bg-sage text-white shadow-sm" : "bg-oat text-taupe-dark"
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                </span>
                <span className="text-xs font-extrabold text-ink">{copy.intentAssemblyTitle}</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-taupe-dark">{copy.intentAssemblyDesc}</p>
            </button>
          </div>

          {/* Optional Quick Search / Code Input (16px on mobile to prevent iOS zoom) */}
          <form onSubmit={handleSubmit} className="space-y-2.5 lg:mt-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.queryPlaceholder}
                className="sm:col-span-2 min-h-[44px] rounded-2xl border border-sand bg-white px-3.5 py-2.5 text-base text-ink placeholder-taupe focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage/20 sm:text-xs"
              />
              <input
                type="text"
                value={errorCode}
                onChange={(e) => setErrorCode(e.target.value)}
                placeholder={copy.codePlaceholder}
                className="min-h-[44px] rounded-2xl border border-sand bg-white px-3.5 py-2.5 text-base text-ink placeholder-taupe focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage/20 sm:text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={isAnalyzing}
              className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl bg-clay px-4 py-3 text-sm font-bold text-white shadow-pill transition hover:bg-clay-dark disabled:opacity-60 sm:text-xs"
            >
              {isAnalyzing ? <Sparkles className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {isAnalyzing ? copy.analyzing : copy.identifyCta}
            </button>
          </form>
        </div>

        {/* Quick-Start Verified Guides */}
        <div className="mt-5 border-t border-sand/70 pt-4">
          <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sage-dark">
            <span>{copy.verifiedCasesHeading}</span>
            <span className="font-mono text-[10px] text-taupe-dark">{sessions.length}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {orderedSessions.map((s) => {
              const active = s.id === activeSessionId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSession(s)}
                  className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-3 text-left text-xs transition ${
                    active
                      ? "bg-sage text-white shadow-pill"
                      : "border border-sand/80 bg-white text-ink hover:border-sage hover:bg-ivory"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{s.applianceName}</div>
                    <div className={`text-[10px] ${active ? "text-white/85" : "text-taupe-dark"}`}>
                      {s.steps.length} {copy.stepWord}s
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold ${
                      active ? "bg-white/20 text-white" : "bg-oat text-taupe-dark"
                    }`}
                  >
                    {s.errorCode}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
