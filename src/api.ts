import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import type {
  ChemicalSummary,
  ChemicalDetail,
  TwaEntry,
  TwaResult,
  MixtureEntry,
  MixtureResult,
  SdsDraft,
  LicenseState,
} from "./types";

// ── Search ────────────────────────────────────────────────────────────────────

export function searchChemicals(
  query: string,
  limit = 80
): Promise<ChemicalSummary[]> {
  return invoke("search_chemicals", { query, limit });
}

export function getChemicalDetail(
  casNumber: string
): Promise<ChemicalDetail | null> {
  return invoke("get_chemical_detail", { casNumber });
}

export function listCarcinogens(
  classFilter: string | null = null
): Promise<ChemicalSummary[]> {
  return invoke("list_carcinogens", { classFilter });
}

export function getChemicalsBulk(
  casNumbers: string[]
): Promise<ChemicalDetail[]> {
  return invoke("get_chemicals_bulk", { casNumbers });
}

// ── Calculator ────────────────────────────────────────────────────────────────

export function computeTwa(
  casNumber: string | null,
  entries: Array<{ durationHours: number; concentration: string; unit: string }>
): Promise<TwaResult> {
  return invoke("compute_twa", { casNumber, entries });
}

export function computeMixture(
  entries: MixtureEntry[]
): Promise<MixtureResult> {
  return invoke("compute_mixture", { entries });
}

// ── Store ─────────────────────────────────────────────────────────────────────

export function storeRead<T>(name: string): Promise<T | null> {
  return invoke<string | null>("store_read", { name }).then((raw) => {
    if (raw === null) return null;
    try { return JSON.parse(raw) as T; } catch { return null; }
  });
}

export function storeWrite<T>(name: string, data: T): Promise<void> {
  return invoke("store_write", { name, content: JSON.stringify(data) });
}

// ── PDF export ────────────────────────────────────────────────────────────────

export interface ExportEntryInput {
  casNumber: string;
  name: string;
  formula?: string | null;
  welLtel?: string | null;
  notations?: string | null;
  note?: string | null;
}

export async function exportCollectionPdf(
  title: string,
  entries: ExportEntryInput[]
): Promise<string | null> {
  const path = await save({
    defaultPath: `${title}.pdf`,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!path) return null;
  await invoke("export_collection_pdf", { path, title, entries });
  return path;
}

export async function exportTwaPdf(
  casNumber: string,
  chemicalName: string,
  entries: TwaEntry[],
  result: TwaResult
): Promise<string | null> {
  const path = await save({
    defaultPath: `twa-${casNumber}.pdf`,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!path) return null;
  await invoke("export_twa_pdf", {
    path,
    input: {
      chemicalName,
      casNumber,
      welLtel: result.ltelLimit ?? null,
      entries: entries.map((e) => ({
        durationHours: e.durationHours,
        concentration: e.concentration,
        unit: e.unit,
      })),
      twaValue: result.twaValue,
      unit: result.unit,
      totalHours: result.totalHours,
      ltelStatus: result.ltelStatus,
      mixtureComponents: null,
      mixtureRatio: null,
      mixtureOverLimit: null,
    },
  });
  return path;
}

export async function exportSdsPdf(draft: SdsDraft): Promise<string | null> {
  const path = await save({
    defaultPath: `sds-${draft.casNumber ?? draft.name}.pdf`,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!path) return null;
  await invoke("export_sds_pdf", { path, draft });
  return path;
}

export interface CompareExportEntry {
  casNumber: string;
  name: string;
  formula?: string | null;
  molecularWeight?: number | null;
  welLtelPpm?: number | null;
  welLtelMgM3?: number | null;
  welStelPpm?: number | null;
  welStelMgM3?: number | null;
  notations?: string | null;
  bmgvValue?: number | null;
  bmgvUnit?: string | null;
  targetOrgans?: string | null;
  incompatibilities?: string | null;
  measurementMethod?: string | null;
  comments?: string | null;
}

export async function exportComparePdf(chemicals: CompareExportEntry[]): Promise<string | null> {
  const path = await save({
    defaultPath: `compare.pdf`,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!path) return null;
  await invoke("export_compare_pdf", { path, chemicals });
  return path;
}

export async function exportCompareCsv(chemicals: CompareExportEntry[]): Promise<string | null> {
  const path = await save({
    defaultPath: `compare.csv`,
    filters: [{ name: "CSV", extensions: ["csv"] }],
  });
  if (!path) return null;
  await invoke("export_compare_csv", { path, chemicals });
  return path;
}

export async function exportCollectionCsv(
  title: string,
  entries: ExportEntryInput[]
): Promise<string | null> {
  const slug = title.toLowerCase().replace(/\s+/g, "-");
  const path = await save({
    defaultPath: `${slug}.csv`,
    filters: [{ name: "CSV", extensions: ["csv"] }],
  });
  if (!path) return null;
  await invoke("export_collection_csv", { path, entries });
  return path;
}

// ── License ───────────────────────────────────────────────────────────────────

export function licenseStatus(): Promise<LicenseState> {
  return invoke("license_status");
}

export function licenseActivate(key: string): Promise<LicenseState> {
  return invoke("license_activate", { key });
}

export function licenseValidate(): Promise<LicenseState> {
  return invoke("license_validate");
}

export function licenseDeactivate(): Promise<LicenseState> {
  return invoke("license_deactivate");
}

export function licenseToggleOverride(): Promise<LicenseState> {
  return invoke("license_toggle_override");
}

export function suggestPictograms(opts: {
  carcinogenClass?: string | null;
  flashPoint?: string | null;
  upperExplosiveLimit?: string | null;
  welLtelMgM3?: number | null;
}): Promise<string[]> {
  return invoke("suggest_pictograms", {
    carcinogenClass: opts.carcinogenClass ?? null,
    flashPoint: opts.flashPoint ?? null,
    upperExplosiveLimit: opts.upperExplosiveLimit ?? null,
    welLtelMgM3: opts.welLtelMgM3 ?? null,
  });
}

// ── Misc ──────────────────────────────────────────────────────────────────────

export function listAbbreviations(): Promise<
  Array<{ abbr: string; expansion: string }>
> {
  return invoke("list_abbreviations");
}
