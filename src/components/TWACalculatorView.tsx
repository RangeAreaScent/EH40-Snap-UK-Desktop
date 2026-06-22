import { useEffect, useRef, useState } from "react";
import { computeMixture, computeTwa, exportTwaPdf, searchChemicals } from "../api";
import type {
  ChemicalSummary,
  ConcentrationUnit,
  MixtureEntry,
  MixtureResult,
  TwaEntry,
  TwaResult,
  TwaStatusKind,
} from "../types";
import { showToast } from "./Toaster";

interface Props {
  initialCas?: string | null;
}

type Mode = "single" | "mixture";

// ── Single chemical TWA ───────────────────────────────────────────────────────

function statusColor(s: TwaStatusKind): string {
  if (s === "safe") return "var(--free)";
  if (s === "over") return "var(--danger)";
  if (s === "atLimit") return "var(--warn)";
  return "var(--text-dim)";
}

function statusLabel(s: TwaStatusKind): string {
  if (s === "safe") return "Below limit";
  if (s === "over") return "Exceeds limit";
  if (s === "atLimit") return "At limit";
  return "Limit unknown";
}

function welLtelDisplay(chem: ChemicalSummary): string | null {
  const ppm = chem.welLtelPpm;
  const mg = chem.welLtelMgM3;
  if (ppm !== null && mg !== null) return `${ppm} ppm / ${mg} mg/m³`;
  if (ppm !== null) return `${ppm} ppm`;
  if (mg !== null) return `${mg} mg/m³`;
  return null;
}

function ChemSearch({
  value,
  onChange,
  placeholder = "Search chemical…",
}: {
  value: ChemicalSummary | null;
  onChange: (c: ChemicalSummary | null) => void;
  placeholder?: string;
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

  if (value) {
    return (
      <div className="sds-chemical-search sds-chemical-search--filled">
        <span className="sds-chemical-search__icon">⌕</span>
        <span className="sds-chemical-search__text">{value.name}</span>
        <span className="sds-chemical-search__cas">{value.casNumber}</span>
        <button style={{ color: "var(--text-faint)", marginLeft: 4, fontSize: 12 }} onClick={() => onChange(null)}>✕</button>
      </div>
    );
  }

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <div className="search-bar" style={{ margin: 0 }}>
        <span className="search-bar__icon">⌕</span>
        <input
          className="search-bar__input"
          placeholder={placeholder}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          autoComplete="off"
          spellCheck={false}
        />
        {query && <button className="search-bar__clear" onClick={() => { setQuery(""); setResults([]); }}>✕</button>}
      </div>
      {open && results.length > 0 && (
        <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 20, background: "var(--pane)", border: "1px solid var(--border)", borderRadius: 8, boxShadow: "var(--shadow)", maxHeight: 260, overflowY: "auto" }}>
          {results.map((r) => (
            <button
              key={r.casNumber}
              style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "9px 12px", textAlign: "left", borderBottom: "1px solid var(--border)", fontSize: 13 }}
              onClick={() => { onChange(r); setQuery(""); setResults([]); setOpen(false); }}
            >
              <span style={{ fontFamily: "monospace", fontWeight: 700, minWidth: 90, fontSize: 12 }}>{r.casNumber}</span>
              <span style={{ flex: 1, color: "var(--text)" }}>{r.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Single mode ───────────────────────────────────────────────────────────────

function SingleMode({ initialCas }: { initialCas?: string | null }) {
  const [chemical, setChemical] = useState<ChemicalSummary | null>(null);
  const [entries, setEntries] = useState<TwaEntry[]>([
    { id: crypto.randomUUID(), durationHours: 8, concentration: "", unit: "ppm" },
  ]);
  const [result, setResult] = useState<TwaResult | null>(null);
  const [computing, setComputing] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!initialCas) return;
    searchChemicals(initialCas, 1).then((res) => {
      if (res.length > 0) setChemical(res[0]);
    }).catch(() => {});
  }, [initialCas]);

  function addEntry() {
    setEntries((prev) => [...prev, { id: crypto.randomUUID(), durationHours: 1, concentration: "", unit: "ppm" }]);
    setResult(null);
  }
  function removeEntry(id: string) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    setResult(null);
  }
  function updateEntry(id: string, field: keyof TwaEntry, value: string | number) {
    setEntries((prev) => prev.map((e) => e.id === id ? { ...e, [field]: value } : e));
    setResult(null);
  }

  async function compute() {
    if (!chemical) { showToast("Select a chemical first"); return; }
    const valid = entries.filter((e) => e.concentration && Number(e.durationHours) > 0);
    if (!valid.length) { showToast("Enter at least one reading"); return; }
    setComputing(true);
    try {
      const res = await computeTwa(chemical.casNumber, valid.map((e) => ({
        durationHours: Number(e.durationHours),
        concentration: e.concentration,
        unit: e.unit,
      })));
      setResult(res);
    } catch (e) {
      showToast(String(e));
    } finally {
      setComputing(false);
    }
  }

  async function exportPdf() {
    if (!chemical || !result) return;
    setExporting(true);
    try {
      const path = await exportTwaPdf(chemical.casNumber, chemical.name, entries, result);
      if (path) showToast(`Saved: ${path}`);
    } catch (e) {
      showToast(String(e));
    } finally {
      setExporting(false);
    }
  }

  const totalHours = entries.reduce((s, e) => s + Number(e.durationHours || 0), 0);
  const welLtel = chemical ? welLtelDisplay(chemical) : null;

  return (
    <div className="calc-scroll">
      <div className="calc-header">
        <div>
          <h2 className="calc-title">TWA Calculator</h2>
          <p className="calc-subtitle">HSE EH40 8-hour time-weighted average</p>
        </div>
        {result && (
          <button className="btn btn--primary" onClick={exportPdf} disabled={exporting}>
            {exporting ? "Saving…" : "Export PDF"}
          </button>
        )}
      </div>

      {/* Chemical selector */}
      <div className="calc-card">
        <div className="calc-card__heading">Chemical</div>
        <ChemSearch value={chemical} onChange={(c) => { setChemical(c); setResult(null); }} />
        {chemical && welLtel && (
          <div style={{ marginTop: 10 }}>
            <div className="rate-card" style={{ minWidth: 200 }}>
              <div className="rate-card__label">WEL LTEL</div>
              <div className="rate-card__value">{welLtel}</div>
            </div>
          </div>
        )}
      </div>

      {/* Measurement entries */}
      <div className="calc-card">
        <div className="calc-card__heading">
          Measurements
          <span style={{ color: "var(--text-faint)", fontWeight: 400, marginLeft: 8, fontSize: 11.5 }}>
            Total: {totalHours.toFixed(1)} h / 8 h
          </span>
        </div>
        <div className="twa-entries">
          {entries.map((entry) => (
            <div key={entry.id} className="twa-entry">
              <div>
                <label className="field-label" style={{ marginTop: 0 }}>Duration (hr)</label>
                <input
                  className="text-input text-input--mono"
                  type="number"
                  min={0.1}
                  max={8}
                  step={0.5}
                  value={entry.durationHours}
                  onChange={(e) => updateEntry(entry.id, "durationHours", parseFloat(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="field-label" style={{ marginTop: 0 }}>Concentration</label>
                <input
                  className="text-input text-input--mono"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="0.00"
                  value={entry.concentration}
                  onChange={(e) => updateEntry(entry.id, "concentration", e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" style={{ marginTop: 0 }}>Unit</label>
                <select
                  className="text-input"
                  value={entry.unit}
                  onChange={(e) => updateEntry(entry.id, "unit", e.target.value as ConcentrationUnit)}
                  style={{ cursor: "pointer" }}
                >
                  <option value="ppm">ppm</option>
                  <option value="mg/m3">mg/m³</option>
                </select>
              </div>
              <button
                className="twa-entry__remove"
                onClick={() => removeEntry(entry.id)}
                disabled={entries.length === 1}
                title="Remove"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="twa-add-btn" onClick={addEntry}>＋ Add measurement</button>
          <button className="btn btn--primary" onClick={compute} disabled={computing} style={{ marginLeft: "auto" }}>
            {computing ? "Computing…" : "Calculate TWA"}
          </button>
        </div>
      </div>

      {/* Result */}
      {result && (
        <div className="calc-card">
          <div className="calc-card__heading">Result</div>
          <div className="calc-result__row calc-result__row--total">
            <span>8-hour TWA</span>
            <div className="calc-result__status">
              <span className="calc-result__amount calc-result__amount--total">
                {result.twaValue} {result.unit}
              </span>
            </div>
          </div>
          {result.ltelLimit ? (
            <div className="calc-result__row">
              <span>vs HSE WEL LTEL ({result.ltelLimit})</span>
              <div className="calc-result__status">
                <div className={`calc-result__status-dot calc-result__status-dot--${result.ltelStatus === "safe" ? "safe" : result.ltelStatus === "unknown" ? "unknown" : "over"}`} />
                <span style={{ fontSize: 13, fontWeight: 600, color: statusColor(result.ltelStatus) }}>
                  {statusLabel(result.ltelStatus)}
                </span>
              </div>
            </div>
          ) : (
            <div className="calc-result__row">
              <span style={{ color: "var(--text-faint)", fontSize: 13 }}>No WEL LTEL found in EH40 database for comparison.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Mixture mode ─────────────────────────────────────────────────────────────

function MixtureMode() {
  const [components, setComponents] = useState<Array<{ id: string; chemical: ChemicalSummary | null; twaValue: string; unit: ConcentrationUnit }>>([
    { id: crypto.randomUUID(), chemical: null, twaValue: "", unit: "ppm" },
    { id: crypto.randomUUID(), chemical: null, twaValue: "", unit: "ppm" },
  ]);
  const [result, setResult] = useState<MixtureResult | null>(null);
  const [computing, setComputing] = useState(false);

  function add() {
    setComponents((prev) => [...prev, { id: crypto.randomUUID(), chemical: null, twaValue: "", unit: "ppm" }]);
    setResult(null);
  }
  function remove(id: string) {
    if (components.length <= 2) return;
    setComponents((prev) => prev.filter((c) => c.id !== id));
    setResult(null);
  }
  function update<K extends "chemical" | "twaValue" | "unit">(id: string, field: K, value: typeof components[0][K]) {
    setComponents((prev) => prev.map((c) => c.id === id ? { ...c, [field]: value } : c));
    setResult(null);
  }

  async function compute() {
    const valid = components.filter((c) => c.chemical && c.twaValue);
    if (valid.length < 2) { showToast("Enter at least 2 components with values"); return; }
    const entries: MixtureEntry[] = valid.map((c) => ({
      casNumber: c.chemical!.casNumber,
      twaValue: c.twaValue,
      unit: c.unit,
    }));
    setComputing(true);
    try {
      setResult(await computeMixture(entries));
    } catch (e) {
      showToast(String(e));
    } finally {
      setComputing(false);
    }
  }

  return (
    <div className="calc-scroll">
      <div className="calc-header">
        <div>
          <h2 className="calc-title">Mixture Formula</h2>
          <p className="calc-subtitle">HSE COSHH mixture rule (Schedule 2a): ∑ Cᵢ / WELᵢ ≤ 1</p>
        </div>
      </div>

      <div className="calc-card">
        <div className="calc-card__heading">Components</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 14 }}>
          {components.map((comp, ci) => (
            <div key={comp.id} style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto", gap: 8, alignItems: "end" }}>
              <div>
                {ci === 0 && <div className="field-label" style={{ marginTop: 0 }}>Chemical</div>}
                <ChemSearch
                  value={comp.chemical}
                  onChange={(c) => update(comp.id, "chemical", c)}
                  placeholder="Search chemical…"
                />
              </div>
              <div>
                {ci === 0 && <div className="field-label" style={{ marginTop: 0 }}>Measured TWA</div>}
                <input
                  className="text-input text-input--mono"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="0.00"
                  value={comp.twaValue}
                  onChange={(e) => { update(comp.id, "twaValue", e.target.value); }}
                  style={{ width: 100 }}
                />
              </div>
              <div>
                {ci === 0 && <div className="field-label" style={{ marginTop: 0 }}>Unit</div>}
                <select
                  className="text-input"
                  value={comp.unit}
                  onChange={(e) => update(comp.id, "unit", e.target.value as ConcentrationUnit)}
                  style={{ cursor: "pointer", width: 80 }}
                >
                  <option value="ppm">ppm</option>
                  <option value="mg/m3">mg/m³</option>
                </select>
              </div>
              <button
                className="twa-entry__remove"
                onClick={() => remove(comp.id)}
                disabled={components.length <= 2}
                title="Remove"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        {components.length < 8 && (
          <button className="twa-add-btn" onClick={add}>＋ Add component</button>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
          <button className="btn btn--primary" onClick={compute} disabled={computing}>
            {computing ? "Computing…" : "Calculate Mixture"}
          </button>
        </div>
      </div>

      {result && (
        <div className="calc-card">
          <div className="calc-card__heading">Mixture Result</div>
          <table className="mixture-table">
            <thead>
              <tr>
                <th>Chemical</th>
                <th>Measured</th>
                <th>WEL LTEL</th>
                <th>Cᵢ / WELᵢ</th>
              </tr>
            </thead>
            <tbody>
              {result.components.map((c) => (
                <tr key={c.casNumber}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: 11, color: "var(--text-faint)", fontFamily: "monospace" }}>{c.casNumber}</div>
                  </td>
                  <td style={{ fontFamily: "monospace" }}>{c.twaValue} {c.unit}</td>
                  <td style={{ fontFamily: "monospace" }}>{c.limitUsed} ppm</td>
                  <td style={{ fontFamily: "monospace", color: parseFloat(c.ratio) > 0.5 ? "var(--warn)" : "var(--text)" }}>{c.ratio}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.missingLimits.length > 0 && (
            <p style={{ fontSize: 12, color: "var(--warn)", marginTop: 10 }}>
              No WEL LTEL data for: {result.missingLimits.join(", ")}
            </p>
          )}
          <div className={`mixture-ratio-row${result.isOverLimit ? " mixture-ratio-row--over" : " mixture-ratio-row--safe"}`}>
            <span>∑ Cᵢ / WELᵢ</span>
            <span style={{ fontFamily: "monospace", fontSize: 20 }}>
              {result.mixtureRatio}
              <span style={{ fontSize: 13, fontWeight: 400, marginLeft: 8 }}>
                {result.isOverLimit ? "— EXCEEDS LIMIT" : "— Below limit"}
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function TWACalculatorView({ initialCas }: Props) {
  const [mode, setMode] = useState<Mode>("single");

  return (
    <div className="calc-pane">
      <div style={{ display: "flex", gap: 0, padding: "12px 20px 0", borderBottom: "1px solid var(--border)" }}>
        <button
          className={`segmented__opt${mode === "single" ? " segmented__opt--on" : ""}`}
          style={{ padding: "8px 18px", borderRadius: "8px 0 0 8px", border: "1px solid var(--border)", borderRight: mode === "single" ? undefined : "none" }}
          onClick={() => setMode("single")}
        >
          Single Chemical
        </button>
        <button
          className={`segmented__opt${mode === "mixture" ? " segmented__opt--on" : ""}`}
          style={{ padding: "8px 18px", borderRadius: "0 8px 8px 0", border: "1px solid var(--border)", borderLeft: mode === "mixture" ? undefined : "none" }}
          onClick={() => setMode("mixture")}
        >
          Mixture
        </button>
      </div>
      {mode === "single" ? <SingleMode initialCas={initialCas} /> : <MixtureMode />}
    </div>
  );
}
