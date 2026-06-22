import { useEffect, useRef, useState } from "react";
import { exportCompareCsv, exportComparePdf, getChemicalDetail, searchChemicals } from "../api";
import { showToast } from "./Toaster";
import { useAppData } from "../state";
import type { ChemicalDetail, ChemicalSummary, CompareSlot } from "../types";

function fmtNum(v: number | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  return String(v);
}

const COMPARE_ROWS: Array<{ label: string; get: (d: ChemicalDetail) => string | null; mono?: boolean }> = [
  { label: "CAS", get: (d) => d.casNumber, mono: true },
  { label: "Formula", get: (d) => d.formula, mono: true },
  { label: "Mol. weight", get: (d) => fmtNum(d.molecularWeight), mono: true },
  { label: "WEL LTEL (ppm)", get: (d) => fmtNum(d.welLtelPpm) },
  { label: "WEL LTEL (mg/m³)", get: (d) => fmtNum(d.welLtelMgM3) },
  { label: "WEL STEL (ppm)", get: (d) => fmtNum(d.welStelPpm) },
  { label: "WEL STEL (mg/m³)", get: (d) => fmtNum(d.welStelMgM3) },
  { label: "Notations", get: (d) => {
    if (!d.notations) return null;
    try { return (JSON.parse(d.notations) as string[]).join(", "); } catch { return d.notations; }
  }},
  { label: "BMGV", get: (d) => d.bmgvValue !== null ? `${d.bmgvValue}${d.bmgvUnit ? " " + d.bmgvUnit : ""}` : null },
  { label: "Target organs", get: (d) => d.targetOrgans },
  { label: "Incompatibilities", get: (d) => d.incompatibilities },
  { label: "Measurement", get: (d) => d.measurementMethod },
  { label: "Comments", get: (d) => d.comments },
];

// ── Slot search dropdown ──────────────────────────────────────────────────────

function SlotSearch({
  slot,
  index,
  onSet,
  onClear,
}: {
  slot: CompareSlot;
  index: number;
  onSet: (index: number, cas: string, detail: ChemicalDetail) => void;
  onClear: (index: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChemicalSummary[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults([]); return; }
    let active = true;
    const t = setTimeout(() => {
      searchChemicals(q, 8).then((r) => { if (active) setResults(r); }).catch(() => {});
    }, 180);
    return () => { active = false; clearTimeout(t); };
  }, [query]);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  async function pick(chem: ChemicalSummary) {
    const detail = await getChemicalDetail(chem.casNumber);
    if (detail) { onSet(index, chem.casNumber, detail); }
    setQuery(""); setResults([]); setOpen(false);
  }

  if (slot.detail) {
    const notations = slot.detail.notations ? (() => {
      try { return (JSON.parse(slot.detail!.notations!) as string[]); } catch { return []; }
    })() : [];
    return (
      <div className="compare-slot compare-slot--filled">
        <div style={{ display: "flex", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div className="compare-slot__name">{slot.detail.name}</div>
            <div className="compare-slot__cas">{slot.detail.casNumber}</div>
            {notations.length > 0 && (
              <div style={{ marginTop: 4, display: "flex", gap: 4, flexWrap: "wrap" }}>
                {notations.map((n) => (
                  <span key={n} className={`badge ${n.toLowerCase() === "carc" ? "badge--ca" : "badge--nota"}`}>{n}</span>
                ))}
              </div>
            )}
          </div>
          <button className="compare-slot__clear" onClick={() => onClear(index)} title="Remove">✕</button>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="compare-slot" style={{ position: "relative" }}>
      <div className="compare-slot__search" onClick={() => setOpen(true)}>
        <span className="search-bar__icon" style={{ fontSize: 14 }}>⌕</span>
        <input
          className="search-bar__input"
          placeholder={`Slot ${index + 1} — Search…`}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          autoComplete="off"
          spellCheck={false}
          style={{ fontSize: 13 }}
        />
      </div>
      {open && results.length > 0 && (
        <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 20, background: "var(--pane)", border: "1px solid var(--border)", borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,0.16)", maxHeight: 260, overflowY: "auto" }}>
          {results.map((r) => (
            <button
              key={r.casNumber}
              style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "8px 12px", textAlign: "left", borderBottom: "1px solid var(--border)", fontSize: 12 }}
              onClick={() => pick(r)}
            >
              <span style={{ fontFamily: "monospace", fontWeight: 700, minWidth: 80 }}>{r.casNumber}</span>
              <span style={{ flex: 1 }}>{r.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function CompareView() {
  const { compareSlots, setCompareSlot, clearCompareSlots } = useAppData();
  const [numSlots, setNumSlots] = useState(2);
  const [exporting, setExporting] = useState<"pdf" | "csv" | null>(null);

  function setDetail(index: number, _cas: string, detail: ChemicalDetail) {
    setCompareSlot(index, { casNumber: detail.casNumber, detail });
  }
  function clearSlot(index: number) {
    setCompareSlot(index, { casNumber: null, detail: null });
  }

  const activeSlots = compareSlots.slice(0, numSlots);
  const filledDetails = activeSlots.map((s) => s.detail).filter((d): d is ChemicalDetail => d !== null);

  function buildChemicals() {
    return filledDetails.map((d) => ({
      casNumber: d.casNumber,
      name: d.name,
      formula: d.formula,
      molecularWeight: d.molecularWeight,
      welLtelPpm: d.welLtelPpm,
      welLtelMgM3: d.welLtelMgM3,
      welStelPpm: d.welStelPpm,
      welStelMgM3: d.welStelMgM3,
      notations: d.notations,
      bmgvValue: d.bmgvValue,
      bmgvUnit: d.bmgvUnit,
      targetOrgans: d.targetOrgans,
      incompatibilities: d.incompatibilities,
      measurementMethod: d.measurementMethod,
      comments: d.comments,
    }));
  }

  async function exportPdf() {
    if (filledDetails.length < 2 || exporting) return;
    setExporting("pdf");
    try {
      const path = await exportComparePdf(buildChemicals());
      if (path) showToast("Comparison exported as PDF");
    } catch { showToast("Export failed"); }
    finally { setExporting(null); }
  }

  async function exportCsv() {
    if (filledDetails.length < 2 || exporting) return;
    setExporting("csv");
    try {
      const path = await exportCompareCsv(buildChemicals());
      if (path) showToast("Comparison exported as CSV");
    } catch { showToast("Export failed"); }
    finally { setExporting(null); }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() === "e" && !e.shiftKey) { e.preventDefault(); exportPdf(); }
      if (e.key.toLowerCase() === "e" && e.shiftKey)  { e.preventDefault(); exportCsv(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filledDetails, exporting]);

  return (
    <div className="compare-pane">
      <div className="compare-scroll">
        <div className="compare-header">
          <h2 className="compare-title">Compare</h2>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "var(--text-faint)" }}>Slots:</span>
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                className={`btn${numSlots === n ? " btn--primary" : ""}`}
                style={{ padding: "4px 10px", fontSize: 12 }}
                onClick={() => setNumSlots(n)}
              >
                {n}
              </button>
            ))}
            {filledDetails.length >= 2 && (
              <>
                <button
                  className="btn"
                  style={{ marginLeft: 8, fontSize: 12 }}
                  disabled={exporting !== null}
                  onClick={exportPdf}
                  title="Export landscape PDF (⌘E)"
                >
                  {exporting === "pdf" ? "…" : "PDF"}
                </button>
                <button
                  className="btn"
                  style={{ fontSize: 12 }}
                  disabled={exporting !== null}
                  onClick={exportCsv}
                  title="Export CSV (⌘⇧E)"
                >
                  {exporting === "csv" ? "…" : "CSV"}
                </button>
              </>
            )}
            {filledDetails.length > 0 && (
              <button className="btn" style={{ fontSize: 12 }} onClick={clearCompareSlots}>
                Clear all
              </button>
            )}
          </div>
        </div>

        {/* Slot cards */}
        <div className="compare-slots" style={{ "--compare-cols": numSlots } as React.CSSProperties}>
          {activeSlots.map((slot, i) => (
            <SlotSearch key={i} slot={slot} index={i} onSet={setDetail} onClear={clearSlot} />
          ))}
        </div>

        {/* Comparison table */}
        {filledDetails.length >= 2 ? (
          <div className="compare-table-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th style={{ width: 120 }}>Property</th>
                  {filledDetails.map((d) => (
                    <th key={d.casNumber}>{d.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => {
                  const values = filledDetails.map((d) => row.get(d));
                  if (values.every((v) => !v)) return null;
                  return (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      {values.map((val, vi) => (
                        <td key={vi}>
                          {val ? (
                            <span className={[
                              "compare-value",
                              row.mono ? "compare-value--mono" : "",
                            ].filter(Boolean).join(" ")}>
                              {val}
                            </span>
                          ) : (
                            <span className="compare-value compare-value--empty">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="state-msg">
            <p className="state-msg__title">Add chemicals to compare</p>
            <p>Search a slot above, or open a chemical's detail panel and press <kbd>⇄</kbd> to fill the next empty slot.</p>
            <div className="state-msg__cta">
              <button
                className="state-msg__cta-btn"
                onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "1", metaKey: true }))}
              >
                Go to Search
              </button>
            </div>
            <p className="state-msg__hint">Compare up to 4 chemicals side-by-side. Export as PDF (<kbd>⌘E</kbd>) or CSV (<kbd>⌘⇧E</kbd>).</p>
          </div>
        )}
      </div>
    </div>
  );
}
