import { useEffect, useRef, useState } from "react";
import { exportSdsPdf, getChemicalDetail, searchChemicals, suggestPictograms } from "../api";
import { useAppData } from "../state";
import type { ChemicalDetail, ChemicalSummary, GhsPictogram, SdsDraft, SdsSection } from "../types";
import { GHS_LABELS, SDS_SECTION_TITLES } from "../types";
import { showToast } from "./Toaster";

// ── GHS pictogram emoji map ───────────────────────────────────────────────────

const GHS_EMOJI: Record<GhsPictogram, string> = {
  GHS01: "💥", GHS02: "🔥", GHS03: "🔆", GHS04: "🫙",
  GHS05: "⚗️",  GHS06: "☠️",  GHS07: "⚠️",  GHS08: "🫀",
  GHS09: "🌿",
};
const ALL_GHS: GhsPictogram[] = ["GHS01","GHS02","GHS03","GHS04","GHS05","GHS06","GHS07","GHS08","GHS09"];

// Section hints shown below the title
const SECTION_HINTS: string[] = [
  "Product identifier, manufacturer info, recommended use",
  "GHS classification, signal word, hazard & precautionary statements",
  "Chemical name, CAS number, concentration range",
  "First aid measures for different exposure routes",
  "Suitable extinguishing media, special hazards, protective equipment",
  "Personal precautions, environmental precautions, cleanup methods",
  "Precautions for safe handling and storage conditions",
  "Occupational exposure limits, engineering controls, PPE",
  "Appearance, odor, pH, boiling point, flash point, etc.",
  "Reactivity, chemical stability, conditions to avoid",
  "Acute toxicity, skin/eye irritation, sensitization, carcinogenicity",
  "Aquatic toxicity, persistence, bioaccumulation",
  "Waste treatment methods, disposal considerations",
  "UN number, shipping name, hazard class, packing group",
  "OSHA/EPA regulatory information, state right-to-know",
  "Revision date, preparation notes, disclaimer",
];

// ── Chemical picker ───────────────────────────────────────────────────────────

function ChemPicker({
  value,
  onChange,
}: {
  value: { casNumber: string; name: string } | null;
  onChange: (c: ChemicalSummary | null) => void;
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
        <span className="sds-chemical-search__icon">🧪</span>
        <span className="sds-chemical-search__text">{value.name}</span>
        <span className="sds-chemical-search__cas">{value.casNumber}</span>
        <button style={{ marginLeft: 8, color: "var(--text-faint)", fontSize: 12 }} onClick={() => onChange(null)}>✕</button>
      </div>
    );
  }

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <div className="sds-chemical-search" onClick={() => setOpen(true)}>
        <span className="sds-chemical-search__icon">⌕</span>
        <input
          className="search-bar__input"
          placeholder="Search EH40 database to auto-fill sections…"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          autoComplete="off"
          spellCheck={false}
          style={{ fontSize: 13, flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--text)" }}
        />
      </div>
      {open && results.length > 0 && (
        <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 20, background: "var(--pane)", border: "1px solid var(--border)", borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,0.16)", maxHeight: 280, overflowY: "auto" }}>
          {results.map((r) => (
            <button
              key={r.casNumber}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "9px 14px", textAlign: "left", borderBottom: "1px solid var(--border)", fontSize: 13 }}
              onClick={() => { onChange(r); setQuery(""); setResults([]); setOpen(false); }}
            >
              <span style={{ fontFamily: "monospace", fontWeight: 700, minWidth: 90, fontSize: 12 }}>{r.casNumber}</span>
              <span style={{ flex: 1 }}>{r.name}</span>
              {r.notations && <span className="badge badge--nota">{r.notations}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Auto-fill: build section content from ChemicalDetail ─────────────────────

function autoFillSections(d: ChemicalDetail): Partial<Record<number, string>> {
  const s: Partial<Record<number, string>> = {};

  // Section 1 — Identification
  s[1] = [
    `Product Name: ${d.name}`,
    d.formula ? `Chemical Formula: ${d.formula}` : null,
    `CAS Number: ${d.casNumber}`,
  ].filter(Boolean).join("\n");

  // Section 3 — Composition
  s[3] = [
    `Chemical Name: ${d.name}`,
    d.synonyms ? `Synonyms: ${d.synonyms}` : null,
    `CAS Number: ${d.casNumber}`,
    d.formula ? `Molecular Formula: ${d.formula}` : null,
    d.molecularWeight != null ? `Molecular Weight: ${d.molecularWeight}` : null,
  ].filter(Boolean).join("\n");

  // Section 4 — First Aid
  if (d.firstAid) s[4] = d.firstAid;

  // Section 8 — Exposure Controls / PPE
  const welLtel = d.welLtelPpm != null && d.welLtelMgM3 != null
    ? `WEL LTEL: ${d.welLtelPpm} ppm / ${d.welLtelMgM3} mg/m³`
    : d.welLtelPpm != null ? `WEL LTEL: ${d.welLtelPpm} ppm`
    : d.welLtelMgM3 != null ? `WEL LTEL: ${d.welLtelMgM3} mg/m³`
    : null;
  const ec = [
    welLtel,
    d.ppeRecommendation ? `\nPersonal Protective Equipment:\n${d.ppeRecommendation}` : null,
    d.measurementMethod ? `\nMeasurement Methods:\n${d.measurementMethod}` : null,
  ].filter(Boolean);
  if (ec.length) s[8] = ec.join("\n");

  // Section 10 — Stability & Reactivity
  if (d.incompatibilities) s[10] = `Incompatibilities / Materials to Avoid:\n${d.incompatibilities}`;

  // Section 11 — Toxicological Information
  const notationsRaw = d.notations ? (() => {
    try { return (JSON.parse(d.notations) as string[]).join(", "); } catch { return d.notations; }
  })() : null;
  const tox = [
    d.targetOrgans ? `Target Organs: ${d.targetOrgans}` : null,
    notationsRaw ? `Notations: ${notationsRaw}` : null,
    d.ghsClassification ? `GHS Classification: ${d.ghsClassification}` : null,
  ].filter(Boolean);
  if (tox.length) s[11] = tox.join("\n");

  return s;
}

function buildSections(autoFill: Partial<Record<number, string>>): SdsSection[] {
  return SDS_SECTION_TITLES.map((title, i) => ({
    number: i + 1,
    title,
    content: autoFill[i + 1] ?? "",
    autoFilled: !!(autoFill[i + 1]),
  }));
}

// ── Draft editor ──────────────────────────────────────────────────────────────

function DraftEditor({
  draft: initialDraft,
  onSave,
  onDelete,
  onBack,
}: {
  draft: SdsDraft;
  onSave: (d: SdsDraft) => void;
  onDelete: (id: string) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<SdsDraft>(initialDraft);
  const [activeSection, setActiveSection] = useState(1);
  const [exporting, setExporting] = useState(false);

  function updateSection(num: number, content: string) {
    setDraft((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      sections: prev.sections.map((s) =>
        s.number === num ? { ...s, content, autoFilled: false } : s
      ),
    }));
  }

  function togglePictogram(p: GhsPictogram) {
    setDraft((prev) => ({
      ...prev,
      pictograms: prev.pictograms.includes(p)
        ? prev.pictograms.filter((x) => x !== p)
        : [...prev.pictograms, p],
    }));
  }

  async function applyChemical(chem: ChemicalSummary | null) {
    if (!chem) {
      setDraft((prev) => ({ ...prev, casNumber: null, chemicalName: "", sections: buildSections({}) }));
      return;
    }
    let detail: ChemicalDetail | null = null;
    try { detail = await getChemicalDetail(chem.casNumber); } catch { /* ignore */ }
    const fills = detail ? autoFillSections(detail) : {};
    let suggestedPics: GhsPictogram[] = [];
    if (detail) {
      try {
        suggestedPics = (await suggestPictograms({
          carcinogenClass: detail.notations?.includes("Carc") ? "Carc" : null,
          flashPoint: null,
          upperExplosiveLimit: null,
          welLtelMgM3: detail.welLtelMgM3 ?? null,
        })) as GhsPictogram[];
      } catch { /* ignore */ }
    }
    setDraft((prev) => ({
      ...prev,
      casNumber: chem.casNumber,
      chemicalName: chem.name,
      sections: buildSections(fills),
      pictograms: suggestedPics.length > 0 ? suggestedPics : prev.pictograms,
      updatedAt: Date.now(),
    }));
    showToast("Auto-filled from EH40 database");
  }

  async function exportPdf() {
    setExporting(true);
    try {
      const path = await exportSdsPdf(draft);
      if (path) showToast(`Saved: ${path}`);
    } catch (e) {
      showToast(String(e));
    } finally {
      setExporting(false);
    }
  }

  function save() {
    onSave({ ...draft, updatedAt: Date.now() });
    showToast("Saved");
  }

  const filledCount = draft.sections.filter((s) => s.content.trim()).length;
  const progress = Math.round((filledCount / 16) * 100);
  const curSection = draft.sections.find((s) => s.number === activeSection);

  return (
    <div className="sds-layout">
      {/* Left nav */}
      <nav className="sds-nav">
        <div className="sds-nav__header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button style={{ color: "var(--text-dim)", fontSize: 18, lineHeight: 1, padding: "2px 4px" }} onClick={onBack}>‹</button>
            <div className="sds-nav__title">Sections</div>
          </div>
          <div className="sds-nav__progress">
            <div className="sds-nav__progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="sds-nav__progress-label">{filledCount}/16 sections filled</div>
        </div>
        <div className="sds-nav__list">
          {draft.sections.map((s) => (
            <button
              key={s.number}
              className={`sds-nav-item${activeSection === s.number ? " sds-nav-item--active" : ""}`}
              onClick={() => setActiveSection(s.number)}
            >
              <span className="sds-nav-item__num">{s.number}</span>
              <span style={{ flex: 1, fontSize: 11.5, lineHeight: 1.3, textAlign: "left" }}>{s.title}</span>
              {s.autoFilled && !s.content.trim() ? null :
               s.content.trim() ? (
                s.autoFilled
                  ? <span className="sds-nav-item__auto">AUTO</span>
                  : <span className="sds-nav-item__check">✓</span>
               ) : null}
            </button>
          ))}
        </div>
      </nav>

      {/* Right body */}
      <div className="sds-body">
        <div className="sds-content">
          {/* Draft name + actions */}
          <div className="sds-draft-bar">
            <input
              className="sds-draft-bar__name"
              placeholder="SDS title…"
              value={draft.name}
              onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
            />
            <button className="btn" onClick={save}>Save draft</button>
            <button className="btn btn--primary" onClick={exportPdf} disabled={exporting}>
              {exporting ? "Exporting…" : "Export PDF"}
            </button>
            <button className="btn btn--danger" style={{ marginLeft: 4 }} onClick={() => { onDelete(draft.id); onBack(); }}>Delete</button>
          </div>

          {/* Chemical selector */}
          <ChemPicker
            value={draft.casNumber ? { casNumber: draft.casNumber, name: draft.chemicalName } : null}
            onChange={applyChemical}
          />

          {/* GHS Pictograms (shown on section 2) */}
          {activeSection === 2 && (
            <div className="calc-card" style={{ marginBottom: 20 }}>
              <div className="calc-card__heading">GHS Pictograms</div>
              <div className="sds-pictograms">
                {ALL_GHS.map((p) => (
                  <button
                    key={p}
                    className={`sds-pictogram${draft.pictograms.includes(p) ? " sds-pictogram--selected" : ""}`}
                    onClick={() => togglePictogram(p)}
                    title={GHS_LABELS[p]}
                  >
                    <span className="sds-pictogram__icon">{GHS_EMOJI[p]}</span>
                    <span className="sds-pictogram__label">{p}</span>
                  </button>
                ))}
              </div>
              {draft.pictograms.length > 0 && (
                <p style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 8 }}>
                  Selected: {draft.pictograms.map((p) => GHS_LABELS[p]).join(", ")}
                </p>
              )}
            </div>
          )}

          {/* Section editor */}
          {curSection && (
            <div className="sds-section-editor">
              <div className="sds-section-editor__heading">
                <span className="sds-section-editor__num">§{curSection.number}</span>
                <span className="sds-section-editor__title">{curSection.title}</span>
                {curSection.autoFilled && (
                  <span className="sds-section-editor__auto-badge">Auto-filled</span>
                )}
              </div>
              {SECTION_HINTS[curSection.number - 1] && (
                <p className="sds-section-editor__hint">{SECTION_HINTS[curSection.number - 1]}</p>
              )}
              <textarea
                className="textarea-input"
                style={{ minHeight: 200, fontSize: 13.5 }}
                placeholder={`Enter content for Section ${curSection.number}…`}
                value={curSection.content}
                onChange={(e) => updateSection(curSection.number, e.target.value)}
              />
            </div>
          )}

          {/* Section navigation buttons */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
            <button
              className="btn"
              disabled={activeSection <= 1}
              onClick={() => setActiveSection((n) => Math.max(1, n - 1))}
            >
              ‹ Previous
            </button>
            <span style={{ fontSize: 12, color: "var(--text-faint)", alignSelf: "center" }}>
              {activeSection} / 16
            </span>
            <button
              className="btn btn--primary"
              disabled={activeSection >= 16}
              onClick={() => setActiveSection((n) => Math.min(16, n + 1))}
            >
              Next ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Draft list ────────────────────────────────────────────────────────────────

function newDraft(): SdsDraft {
  return {
    id: crypto.randomUUID(),
    name: "",
    casNumber: null,
    chemicalName: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    sections: buildSections({}),
    pictograms: [],
  };
}

export function SDSView() {
  const { sdsDrafts, saveSdsDraft, deleteSdsDraft } = useAppData();
  const [editingId, setEditingId] = useState<string | null>(null);

  const editingDraft = editingId ? sdsDrafts.find((d) => d.id === editingId) ?? null : null;

  if (editingDraft) {
    return (
      <DraftEditor
        draft={editingDraft}
        onSave={saveSdsDraft}
        onDelete={deleteSdsDraft}
        onBack={() => setEditingId(null)}
      />
    );
  }

  return (
    <div className="sds-layout">
      <div className="sds-body">
        <div className="sds-content">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800 }}>SDS Writer</h2>
            <button
              className="btn btn--primary"
              onClick={() => {
                const draft = newDraft();
                saveSdsDraft(draft);
                setEditingId(draft.id);
              }}
            >
              ＋ New SDS
            </button>
          </div>

          {sdsDrafts.length === 0 ? (
            <div className="state-msg">
              <p className="state-msg__title">No drafts yet</p>
              <p>Create an SDS draft to get started.</p>
              <p style={{ marginTop: 8, color: "var(--text-faint)", fontSize: 12 }}>
                Select an EH40 substance to auto-fill Sections 1, 3, 4, 8–11, 14.
              </p>
            </div>
          ) : (
            <div className="sds-drafts-list">
              {sdsDrafts.map((d) => {
                const filled = d.sections.filter((s) => s.content.trim()).length;
                return (
                  <button
                    key={d.id}
                    className="sds-draft-row"
                    onClick={() => setEditingId(d.id)}
                  >
                    <div>
                      <div className="sds-draft-row__name">
                        {d.name || (d.chemicalName ? `SDS — ${d.chemicalName}` : "Untitled SDS")}
                      </div>
                      {d.casNumber && (
                        <div style={{ fontSize: 11.5, color: "var(--text-faint)", fontFamily: "monospace" }}>
                          {d.casNumber} · {d.chemicalName}
                        </div>
                      )}
                    </div>
                    <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ fontSize: 12, color: "var(--text-faint)" }}>{filled}/16 sections</div>
                      <div style={{ width: 60, height: 4, background: "var(--border)", borderRadius: 4, overflow: "hidden" }}>
                        <div style={{ width: `${Math.round(filled / 16 * 100)}%`, height: "100%", background: "var(--accent)", borderRadius: 4 }} />
                      </div>
                    </div>
                    <span className="sds-draft-row__chevron">›</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
