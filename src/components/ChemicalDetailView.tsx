import { useEffect, useState } from "react";
import { getChemicalDetail } from "../api";
import { useAppData } from "../state";
import type { ChemicalDetail, CollectionItem, Favorite } from "../types";
import { AddToCollectionModal } from "./AddToCollectionModal";
import { showToast } from "./Toaster";

interface Props {
  casNumber: string | null;
  onTwa?: (casNumber: string) => void;
  onCompare?: (casNumber: string) => void;
  onConvert?: (casNumber: string) => void;
  onClose?: () => void;
}

function formatWel(ppm: number | null, mg: number | null): string | null {
  if (ppm !== null && mg !== null) return `${ppm} ppm / ${mg} mg/m³`;
  if (ppm !== null) return `${ppm} ppm`;
  if (mg !== null) return `${mg} mg/m³`;
  return null;
}

function parseNotations(raw: string | null): string[] {
  if (!raw) return [];
  try { return JSON.parse(raw) as string[]; } catch { return []; }
}

interface GhsData {
  source: string;
  signal: string | null;
  h_codes: string[];
  h_statements: string[];
}

function parseGhs(raw: string | null): GhsData | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    if (typeof d?.source === "string" && Array.isArray(d?.h_codes)) return d as GhsData;
  } catch { /* fall through */ }
  return null;
}

export function ChemicalDetailView({ casNumber, onTwa, onCompare, onConvert, onClose }: Props) {
  const [detail, setDetail] = useState<ChemicalDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingToCollection, setAddingToCollection] = useState(false);
  const { isFavorite, addFavorite, removeFavorite, pushRecent } = useAppData();

  useEffect(() => {
    if (!casNumber) { setDetail(null); setError(null); return; }
    let active = true;
    setDetail(null);
    setLoading(true);
    setError(null);
    getChemicalDetail(casNumber)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        if (!d) { setError(`Chemical "${casNumber}" was not found.`); return; }
        pushRecent(d.casNumber);
      })
      .catch((e) => { if (active) { setDetail(null); setError(String(e)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casNumber]);

  if (!casNumber) return <EmptyDetail />;
  if (loading) return <div className="detail-pane detail-pane--empty"><p>Loading…</p></div>;
  if (error || !detail) return <div className="detail-pane detail-pane--empty"><p>{error ?? "Not found."}</p></div>;

  const fav = isFavorite(detail.casNumber);
  const notations = parseNotations(detail.notations);
  const welLtel = formatWel(detail.welLtelPpm, detail.welLtelMgM3);
  const welStel = formatWel(detail.welStelPpm, detail.welStelMgM3);
  const ghs = parseGhs(detail.ghsClassification);
  const coshhRegs = parseNotations(detail.coshhRegulationLink);

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast("Copy failed");
    }
  }

  const collectionItem: CollectionItem = {
    casNumber: detail.casNumber,
    name: detail.name,
    formula: detail.formula,
    welLtel,
    notations: detail.notations,
    addedAt: Date.now(),
  };

  const favItem: Favorite = {
    casNumber: detail.casNumber,
    name: detail.name,
    formula: detail.formula,
    welLtel,
    notations: detail.notations,
    addedAt: Date.now(),
  };

  return (
    <div className="detail-pane">
      {onClose && (
        <button className="detail-back" onClick={onClose} title="Back (Esc)">‹ Back</button>
      )}
      <div className="detail-scroll">

        {/* Hero */}
        <div className="detail-hero">
          <div className="detail-hero__actions">
            <button
              className={`star-btn star-btn--lg${fav ? " star-btn--on" : ""}`}
              title={fav ? "Remove from favorites" : "Add to favorites"}
              onClick={() => fav ? removeFavorite(detail.casNumber) : addFavorite(favItem)}
            >
              {fav ? "★" : "☆"}
            </button>
            {onTwa && (
              <button className="icon-btn" title="TWA Calculator" onClick={() => onTwa(detail.casNumber)}>∑</button>
            )}
            {onConvert && (
              <button className="icon-btn" title="Unit Converter (ppm ↔ mg/m³)" onClick={() => onConvert(detail.casNumber)}>⇌</button>
            )}
            {onCompare && (
              <button className="icon-btn" title="Add to Compare" onClick={() => onCompare(detail.casNumber)}>⇄</button>
            )}
            <button className="icon-btn" title="Add to collection" onClick={() => setAddingToCollection(true)}>＋</button>
          </div>
          <div className="detail-hero__code">{detail.casNumber}</div>
          <div className="detail-hero__name">{detail.name}</div>
          {detail.formula && (
            <div className="detail-hero__formula">{detail.formula}</div>
          )}
          {notations.length > 0 && (
            <div className="detail-hero__badges">
              {notations.map((n) => (
                <span key={n} className={`badge ${n.toLowerCase() === "carc" ? "badge--ca" : "badge--nota"}`}>{n}</span>
              ))}
            </div>
          )}
        </div>

        {/* Workplace Exposure Limits */}
        <div className="rate-grid">
          <ExposureCard label="WEL LTEL" value={welLtel} />
          <ExposureCard label="WEL STEL" value={welStel} />
        </div>

        {/* BMGV */}
        {detail.bmgvValue !== null && (
          <div className="section">
            <h3 className="section__heading">Biological Monitoring Guidance Value</h3>
            <DataRow label="BMGV" value={`${detail.bmgvValue}${detail.bmgvUnit ? " " + detail.bmgvUnit : ""}`} mono />
          </div>
        )}

        {/* Copy buttons */}
        <div className="copy-group">
          <button className="copy-btn" onClick={() => copy("CAS", detail.casNumber)}>
            Copy CAS · {detail.casNumber}
          </button>
          <button className="copy-btn" onClick={() => copy("name", detail.name)}>
            Copy name
          </button>
          {detail.formula && (
            <button className="copy-btn" onClick={() => copy("formula", detail.formula!)}>
              Copy formula · {detail.formula}
            </button>
          )}
          <button
            className="copy-btn"
            onClick={() => copy("full", [
              detail.casNumber,
              detail.name,
              detail.formula,
              welLtel && `WEL LTEL: ${welLtel}`,
              welStel && `WEL STEL: ${welStel}`,
              notations.length > 0 && `Notations: ${notations.join(", ")}`,
            ].filter(Boolean).join("\n"))}
          >
            Copy full detail
          </button>
        </div>

        {/* Health Hazard */}
        {detail.targetOrgans && (
          <div className="section">
            <h3 className="section__heading">Health Hazard</h3>
            <DataRow label="Target organs" value={detail.targetOrgans} />
          </div>
        )}

        {/* First Aid */}
        {detail.firstAid && (
          <div className="section">
            <h3 className="section__heading">First Aid</h3>
            <div className="note-text" style={{ userSelect: "text" }}>{detail.firstAid}</div>
          </div>
        )}

        {/* Protection */}
        {detail.ppeRecommendation && (
          <div className="section">
            <h3 className="section__heading">Personal Protective Equipment</h3>
            <div className="note-text" style={{ userSelect: "text" }}>{detail.ppeRecommendation}</div>
          </div>
        )}

        {/* GHS */}
        {ghs && (
          <div className="section">
            <h3 className="section__heading">GHS Classification</h3>
            {ghs.signal && (
              <div className="class-row">
                <span className="class-row__label">Signal</span>
                <span className={`class-row__value ${ghs.signal === "Danger" ? "class-row__value--danger" : ""}`}>{ghs.signal}</span>
              </div>
            )}
            {ghs.h_statements.length > 0 && (
              <ul style={{ margin: "8px 0 6px 0", paddingLeft: 18 }}>
                {ghs.h_statements.map((s, i) => (
                  <li key={i} style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--text)" }}>{s}</li>
                ))}
              </ul>
            )}
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 4 }}>Source: {ghs.source}</div>
          </div>
        )}

        {/* COSHH cross-ref */}
        {coshhRegs.length > 0 && (
          <div className="section">
            <h3 className="section__heading">COSHH 2002 Regulations</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {coshhRegs.map((r) => (
                <span key={r} className="badge badge--nota">{r}</span>
              ))}
            </div>
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6 }}>
              SI 2002/2677 · legislation.gov.uk
            </div>
          </div>
        )}

        {/* Stability */}
        {detail.incompatibilities && (
          <div className="section">
            <h3 className="section__heading">Stability & Reactivity</h3>
            <DataRow label="Incompatibilities" value={detail.incompatibilities} />
          </div>
        )}

        {/* Measurement */}
        {detail.measurementMethod && (
          <div className="section">
            <h3 className="section__heading">Measurement Methods</h3>
            <div className="note-text" style={{ userSelect: "text" }}>{detail.measurementMethod}</div>
          </div>
        )}

        {/* Comments */}
        {detail.comments && (
          <div className="section">
            <h3 className="section__heading">Comments</h3>
            <div className="note-text" style={{ userSelect: "text" }}>{detail.comments}</div>
          </div>
        )}

        {/* Identifiers */}
        <div className="section">
          <h3 className="section__heading">Identifiers</h3>
          <DataRow label="CAS" value={detail.casNumber} mono />
          {detail.molecularWeight !== null && (
            <DataRow label="Mol. weight" value={String(detail.molecularWeight)} mono />
          )}
          {detail.synonyms && <DataRow label="Synonyms" value={detail.synonyms} />}
          {detail.coshhRegulationLink && (
            <DataRow label="COSHH Regs" value={detail.coshhRegulationLink} />
          )}
          {detail.acopL5Reference && (
            <DataRow label="ACOP L5" value={detail.acopL5Reference} />
          )}
        </div>

        <NoteSection casNumber={detail.casNumber} />
      </div>

      {addingToCollection && (
        <AddToCollectionModal item={collectionItem} onClose={() => setAddingToCollection(false)} />
      )}
    </div>
  );
}

function ExposureCard({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rate-card">
      <div className="rate-card__label">{label}</div>
      {value ? (
        <div className="rate-card__value">{value}</div>
      ) : (
        <div className="rate-card__value rate-card__value--none">Not established</div>
      )}
    </div>
  );
}

function DataRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="class-row">
      <span className="class-row__label">{label}</span>
      <span className={`class-row__value${mono ? " class-row__value--mono" : ""}`}>{value}</span>
    </div>
  );
}

function NoteSection({ casNumber }: { casNumber: string }) {
  const { notes, setNote, deleteNote } = useAppData();
  const note = notes[casNumber];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  useEffect(() => { setEditing(false); setDraft(""); }, [casNumber]);

  function save() {
    const t = draft.trim();
    if (t) { setNote(casNumber, t); } else if (note) { deleteNote(casNumber); }
    setEditing(false);
  }

  return (
    <div className="note-section">
      <h3 className="section__heading">Note</h3>
      {editing ? (
        <>
          <textarea
            className="note-input"
            value={draft}
            autoFocus
            placeholder="Add a note for this chemical…"
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="note-actions">
            <button className="btn" onClick={() => setEditing(false)}>Cancel</button>
            <button className="btn btn--primary" onClick={save}>Save</button>
          </div>
        </>
      ) : note ? (
        <>
          <div className="note-text">{note.text}</div>
          <div className="note-actions">
            <button className="btn" onClick={() => { setDraft(note.text); setEditing(true); }}>Edit</button>
            <button className="btn btn--danger" onClick={() => deleteNote(casNumber)}>Delete</button>
          </div>
        </>
      ) : (
        <button className="note-add" onClick={() => { setDraft(""); setEditing(true); }}>
          ＋ Add a note
        </button>
      )}
    </div>
  );
}

function EmptyDetail() {
  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || navigator.userAgent);
  const mod = isMac ? "⌘" : "Ctrl";
  return (
    <div className="detail-pane detail-pane--empty detail-empty">
      <div className="detail-empty__title">Select a chemical</div>
      <div className="detail-empty__hint">Use the list on the left, or try these shortcuts:</div>
      <ul className="detail-empty__keys">
        <li><kbd>↑</kbd> <kbd>↓</kbd> Move through results</li>
        <li><kbd>Esc</kbd> Back to search</li>
        <li><kbd>{mod}K</kbd> Command palette</li>
        <li><kbd>{mod}F</kbd> Focus search</li>
        <li><kbd>{mod}1</kbd>–<kbd>{mod}7</kbd> Jump between tabs</li>
      </ul>
    </div>
  );
}
