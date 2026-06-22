// ── Chemical data ─────────────────────────────────────────────────────────────

export interface ChemicalSummary {
  casNumber: string;
  name: string;
  synonyms: string | null;
  formula: string | null;
  welLtelPpm: number | null;
  welLtelMgM3: number | null;
  welStelPpm: number | null;
  welStelMgM3: number | null;
  notations: string | null; // JSON array e.g. '["Carc","Sk"]'
}

export interface ChemicalDetail {
  casNumber: string;
  name: string;
  synonyms: string | null;
  formula: string | null;
  molecularWeight: number | null;
  welLtelPpm: number | null;
  welLtelMgM3: number | null;
  welStelPpm: number | null;
  welStelMgM3: number | null;
  bmgvValue: number | null;
  bmgvUnit: string | null;
  notations: string | null;
  coshhRegulationLink: string | null;
  acopL5Reference: string | null;
  ghsClassification: string | null;
  firstAid: string | null;
  ppeRecommendation: string | null;
  targetOrgans: string | null;
  incompatibilities: string | null;
  measurementMethod: string | null;
  comments: string | null;
}

// ── User data ─────────────────────────────────────────────────────────────────

export interface Favorite {
  casNumber: string;
  name: string;
  formula: string | null;
  welLtel: string | null;    // pre-formatted "1 ppm / 3.25 mg/m³"
  notations: string | null;  // JSON array string
  addedAt: number;
}

export interface Collection {
  id: string;
  name: string;
  emoji: string;
  createdAt: number;
  items: CollectionItem[];
}

export interface CollectionItem {
  casNumber: string;
  name: string;
  formula: string | null;
  welLtel: string | null;
  notations: string | null;
  addedAt: number;
}

export interface Note {
  text: string;
  editedAt: number;
}
export type NoteMap = Record<string, Note>;

// ── TWA Calculator ────────────────────────────────────────────────────────────

export type ConcentrationUnit = "ppm" | "mg/m3";

export interface TwaEntry {
  id: string;
  durationHours: number;
  concentration: string;
  unit: ConcentrationUnit;
}

export type TwaStatusKind = "safe" | "over" | "atLimit" | "unknown";

export interface TwaResult {
  twaValue: string;
  unit: string;
  totalHours: string;
  ltelStatus: TwaStatusKind;
  ltelLimit: string | null;
}

export interface MixtureEntry {
  casNumber: string;
  twaValue: string;
  unit: ConcentrationUnit;
}

export interface MixtureComponent {
  casNumber: string;
  name: string;
  twaValue: string;
  limitUsed: string;
  ratio: string;
  unit: string;
}

export interface MixtureResult {
  mixtureRatio: string;
  isOverLimit: boolean;
  components: MixtureComponent[];
  missingLimits: string[];
}

// ── SDS Writer ────────────────────────────────────────────────────────────────

export type GhsPictogram =
  | "GHS01" | "GHS02" | "GHS03" | "GHS04" | "GHS05"
  | "GHS06" | "GHS07" | "GHS08" | "GHS09";

export const GHS_LABELS: Record<GhsPictogram, string> = {
  GHS01: "Explosive",
  GHS02: "Flammable",
  GHS03: "Oxidizing",
  GHS04: "Compressed Gas",
  GHS05: "Corrosive",
  GHS06: "Acute Toxic",
  GHS07: "Harmful / Irritant",
  GHS08: "Health Hazard",
  GHS09: "Environmental",
};

export const SDS_SECTION_TITLES: string[] = [
  "Identification",
  "Hazard(s) Identification",
  "Composition / Information on Ingredients",
  "First-Aid Measures",
  "Fire-Fighting Measures",
  "Accidental Release Measures",
  "Handling and Storage",
  "Exposure Controls / Personal Protection",
  "Physical and Chemical Properties",
  "Stability and Reactivity",
  "Toxicological Information",
  "Ecological Information",
  "Disposal Considerations",
  "Transport Information",
  "Regulatory Information",
  "Other Information",
];

export interface SdsSection {
  number: number;
  title: string;
  content: string;
  autoFilled: boolean;
}

export interface SdsDraft {
  id: string;
  name: string;
  casNumber: string | null;
  chemicalName: string;
  createdAt: number;
  updatedAt: number;
  sections: SdsSection[];
  pictograms: GhsPictogram[];
}

// ── Compare ───────────────────────────────────────────────────────────────────

export interface CompareSlot {
  casNumber: string | null;
  detail: ChemicalDetail | null;
}

// ── License ───────────────────────────────────────────────────────────────────

export interface LicenseState {
  unlocked: boolean;
  key: string | null;
  instanceId: string | null;
}
