import { useEffect, useRef, useState } from "react";
import { getChemicalDetail, searchChemicals } from "../api";
import type { ChemicalSummary } from "../types";

type Direction = "ppm_to_mg" | "mg_to_ppm";

// Molar volume of an ideal gas at 25°C, 1 atm — HSE EH40 / COSHH convention.
// HSE EH40 WELs are published using this reference condition.
const MOLAR_VOLUME = 24.45;

interface Props {
  initialCas?: string | null;
}

function ChemicalPicker({
  value,
  onChange,
}: {
  value: { casNumber: string; name: string } | null;
  onChange: (chem: { casNumber: string; name: string; mw: string | null } | null) => void;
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

  async function pick(s: ChemicalSummary) {
    const detail = await getChemicalDetail(s.casNumber);
    const mw = detail?.molecularWeight != null ? String(detail.molecularWeight) : null;
    onChange({ casNumber: s.casNumber, name: s.name, mw });
    setQuery(""); setResults([]); setOpen(false);
  }

  if (value) {
    return (
      <div className="sds-chemical-search sds-chemical-search--filled">
        <span className="sds-chemical-search__icon">⌕</span>
        <span className="sds-chemical-search__text">{value.name}</span>
        <span className="sds-chemical-search__cas">{value.casNumber}</span>
        <button
          style={{ color: "var(--text-faint)", marginLeft: 4, fontSize: 12 }}
          onClick={() => onChange(null)}
          title="Clear chemical"
        >✕</button>
      </div>
    );
  }

  return (
    <div ref={ref} style={{ position: "relative", marginBottom: 20 }}>
      <div className="search-bar" style={{ margin: 0 }}>
        <span className="search-bar__icon">⌕</span>
        <input
          className="search-bar__input"
          placeholder="Search chemical to auto-fill molecular weight (optional)…"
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
              onClick={() => pick(r)}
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

/** Defensive parser for the molecular_weight field (manual user input).
 *
 * Manual entry may contain non-numeric values or ambiguous formats:
 *   - "160,000-560,000" (cellulose) — thousands separator + range
 *   - "350-420" (turpentine) — range
 *   - "222.3 (P₂S₅) 444.6 (P₄S₁₀)" — multiple forms
 *   - "298 (40% hydrogenated)" — primary value + annotation (safe)
 *
 * `parseFloat("160,000-560,000")` returns 160 — silently 1000× too small.
 * This function only auto-fills when the value is unambiguous; otherwise it
 * leaves the input empty and returns the raw text for a UI hint.
 */
function sanitizeMw(raw: string | null): { clean: string; ambiguousRaw: string | null } {
  if (!raw) return { clean: "", ambiguousRaw: null };
  const trimmed = raw.trim();
  if (!trimmed) return { clean: "", ambiguousRaw: null };

  // Comma (likely a thousands separator) → never auto-fill
  if (/,/.test(trimmed)) return { clean: "", ambiguousRaw: raw };

  // Range pattern (digit-digit) outside parentheticals → never auto-fill
  const withoutParens = trimmed.replace(/\([^)]*\)/g, "");
  if (/\d\s*[-–—]\s*\d/.test(withoutParens)) return { clean: "", ambiguousRaw: raw };

  // Extract first decimal number; if none, leave empty and surface raw
  const m = trimmed.match(/\d+(?:\.\d+)?/);
  if (!m) return { clean: "", ambiguousRaw: raw };
  return { clean: m[0], ambiguousRaw: null };
}

function formatResult(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1000) return n.toFixed(1);
  if (abs >= 1) return n.toFixed(3);
  if (abs >= 0.001) return n.toFixed(4);
  return n.toExponential(3);
}

export function UnitConverterView({ initialCas }: Props) {
  const [chemical, setChemical] = useState<{ casNumber: string; name: string } | null>(null);
  const [mw, setMw] = useState<string>("");
  const [mwHint, setMwHint] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction>("ppm_to_mg");
  const [input, setInput] = useState<string>("");

  // Auto-load chemical if launched from detail panel
  useEffect(() => {
    if (!initialCas) return;
    getChemicalDetail(initialCas).then((d) => {
      if (!d) return;
      setChemical({ casNumber: d.casNumber, name: d.name });
      setMw(d.molecularWeight != null ? String(d.molecularWeight) : "");
      setMwHint(null);
    }).catch(() => {});
  }, [initialCas]);

  function handlePicked(picked: { casNumber: string; name: string; mw: string | null } | null) {
    if (!picked) { setChemical(null); setMwHint(null); return; }
    setChemical({ casNumber: picked.casNumber, name: picked.name });
    const { clean, ambiguousRaw } = sanitizeMw(picked.mw);
    setMw(clean);
    setMwHint(ambiguousRaw);
  }

  const mwNum = parseFloat(mw);
  const valNum = parseFloat(input);

  const mwValid = !Number.isNaN(mwNum) && mwNum > 0;
  const valValid = !Number.isNaN(valNum) && valNum >= 0;

  let result = "—";
  let inputUnit = "ppm";
  let outputUnit = "mg/m³";
  if (direction === "mg_to_ppm") {
    inputUnit = "mg/m³";
    outputUnit = "ppm";
  }
  if (mwValid && valValid) {
    const r = direction === "ppm_to_mg"
      ? (valNum * mwNum) / MOLAR_VOLUME
      : (valNum * MOLAR_VOLUME) / mwNum;
    result = formatResult(r);
  }

  function flipDirection() {
    setDirection((d) => (d === "ppm_to_mg" ? "mg_to_ppm" : "ppm_to_mg"));
    setInput("");
  }

  return (
    <div className="calc-pane">
      <div className="calc-scroll">
        <div className="calc-header">
          <div>
            <h2 className="calc-title">Unit Converter</h2>
            <p className="calc-subtitle">Convert airborne concentrations between ppm and mg/m³</p>
          </div>
        </div>

        {/* Chemical (optional) */}
        <div className="calc-card">
          <div className="calc-card__heading">Chemical (optional)</div>
          <ChemicalPicker value={chemical} onChange={handlePicked} />
          <p style={{ fontSize: 11.5, color: "var(--text-faint)", margin: 0 }}>
            Pick a chemical to auto-fill molecular weight, or enter MW manually below.
          </p>
        </div>

        {/* Converter */}
        <div className="calc-card">
          <div className="calc-card__heading">Conversion</div>

          {/* Molecular weight */}
          <div className="conv-field">
            <label className="conv-field__label">Molecular Weight</label>
            <div className="conv-field__row">
              <input
                className="conv-input"
                type="text"
                inputMode="decimal"
                value={mw}
                onChange={(e) => {
                  setMw(e.target.value.replace(/,/g, ""));
                  if (mwHint) setMwHint(null);
                }}
                placeholder={mwHint ? "Enter MW manually" : "e.g. 78.11"}
              />
              <span className="conv-unit">g/mol</span>
            </div>
            {mwHint && (
              <p className="conv-mw-warn">
                ⚠ MW <code>{mwHint}</code> — not a single fixed value.
                Enter a specific molecular weight manually for this conversion.
              </p>
            )}
          </div>

          {/* Direction toggle */}
          <div className="conv-direction">
            <button
              className={`conv-direction__btn${direction === "ppm_to_mg" ? " conv-direction__btn--on" : ""}`}
              onClick={() => setDirection("ppm_to_mg")}
            >
              ppm → mg/m³
            </button>
            <button
              className="conv-direction__swap"
              onClick={flipDirection}
              title="Swap direction"
            >⇄</button>
            <button
              className={`conv-direction__btn${direction === "mg_to_ppm" ? " conv-direction__btn--on" : ""}`}
              onClick={() => setDirection("mg_to_ppm")}
            >
              mg/m³ → ppm
            </button>
          </div>

          {/* Input */}
          <div className="conv-field">
            <label className="conv-field__label">Value</label>
            <div className="conv-field__row">
              <input
                className="conv-input"
                type="text"
                inputMode="decimal"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="0"
              />
              <span className="conv-unit">{inputUnit}</span>
            </div>
          </div>

          {/* Result */}
          <div className="conv-result">
            <div className="conv-result__label">Result</div>
            <div className="conv-result__value">
              <span className="conv-result__num">{result}</span>
              <span className="conv-result__unit">{outputUnit}</span>
            </div>
          </div>
        </div>

        {/* Formula reference */}
        <div className="calc-card">
          <div className="calc-card__heading">Formula</div>
          <div className="conv-formula">
            <code className="conv-formula__line">
              mg/m³ = ppm × MW / 24.45
            </code>
            <code className="conv-formula__line">
              ppm = mg/m³ × 24.45 / MW
            </code>
            <p className="conv-formula__note">
              Reference conditions: <strong>25°C, 1 atm</strong> (molar volume V<sub>m</sub> = 24.45 L/mol).
              This is the HSE EH40 convention — all WELs in this app are published using
              these conditions (EH40/2005 4th ed.).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
