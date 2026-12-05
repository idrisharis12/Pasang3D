export type LanguageCode = "en" | "ms" | "zh";

export interface LocalizedText {
  en: string;
  ms: string;
  zh: string;
}

export type JointType = "pin" | "ball" | "dovetail" | "screw";

export type ActionIconType = "unscrew" | "pull" | "align" | "snap-in" | "print-part";

export type PartLayerGroup = "panels" | "hardware" | "safety" | "shelves";

export interface ExplodedPart {
  partId: string;
  label: LocalizedText;
  explodeVector: [number, number, number];
  jointType: JointType;
  isBrokenTarget?: boolean;
  stlUrl?: string;
  color?: string;
  partCode?: string;
  quantity?: string;
  introducedAtStep?: number;
  layerGroup?: PartLayerGroup;
}

export interface RepairStep {
  stepNumber: number;
  targetPartId: string;
  actionIcon: ActionIconType;
  recommendedExplodePct: number;
  hardwareCallout?: string;
  instruction: LocalizedText;
  warningBadge?: LocalizedText;
}

export interface PrintableFix {
  partId: string;
  partName: string;
  stlUrl: string;
  material: string;
  filamentGrams: number;
  estimatedCostMyr: number;
  oemReplacementMyr: number;
  printMinutes: number;
}

export interface RepairSession {
  id: string;
  applianceName: string;
  category: string;
  errorCode?: string;
  keywords?: string[];
  cachedMode: boolean;
  splitGlbUrl: string;
  hi3dTaskId?: string;
  hi3dSplitTaskId?: string;
  hi3dModelPageUrl?: string;
  arUsdzUrl?: string;
  summary: LocalizedText;
  parts: ExplodedPart[];
  steps: RepairStep[];
  printableFix: PrintableFix;
}

export interface AnalyzeRepairResponse {
  session: RepairSession;
  matchedBy: string;
  latencyMs: number;
}
