import { useEffect, useState } from "react";
import { exportCollectionCsv, exportCollectionPdf } from "../api";
import { useAppData } from "../state";
import type { ChemicalSummary } from "../types";
import { ChemicalRow } from "./ChemicalRow";
import { useListKeyNav } from "../hooks/useListKeyNav";
import { Modal } from "./Modal";
import { showToast } from "./Toaster";

interface Props {
  selectedCas: string | null;
  onSelect: (casNumber: string | null) => void;
}

export function CollectionsView({ selectedCas, onSelect }: Props) {
  const {
    collections,
    createCollection,
    deleteCollection,
    isFavorite,
    addFavorite,
    removeFavorite,
    notes,
  } = useAppData();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("🧪");
  const [exporting, setExporting] = useState<"pdf" | "csv" | null>(null);

  const activeCol = collections.find((c) => c.id === activeId) ?? null;

  function buildEntries() {
    if (!activeCol) return [];
    return activeCol.items.map((item) => ({
      casNumber: item.casNumber,
      name: item.name,
      formula: item.formula,
      welLtel: item.welLtel,
      notations: item.notations,
      note: notes[item.casNumber]?.text ?? null,
    }));
  }

  async function exportPdf() {
    if (!activeCol || exporting) return;
    setExporting("pdf");
    try {
      const path = await exportCollectionPdf(activeCol.name, buildEntries());
      if (path) showToast("Collection exported as PDF");
    } catch (e) { showToast(String(e)); }
    finally { setExporting(null); }
  }

  async function exportCsv() {
    if (!activeCol || exporting) return;
    setExporting("csv");
    try {
      const path = await exportCollectionCsv(activeCol.name, buildEntries());
      if (path) showToast("Collection exported as CSV");
    } catch (e) { showToast(String(e)); }
    finally { setExporting(null); }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || !activeCol) return;
      if (e.key === "e" && !e.shiftKey) { e.preventDefault(); exportPdf(); }
      if (e.key === "e" && e.shiftKey)  { e.preventDefault(); exportCsv(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCol, exporting]);

  const items: ChemicalSummary[] = activeCol
    ? activeCol.items.map((item) => ({
        casNumber: item.casNumber,
        name: item.name,
        synonyms: null,
        formula: item.formula,
        welLtelPpm: null,
        welLtelMgM3: null,
        welStelPpm: null,
        welStelMgM3: null,
        notations: item.notations,
      }))
    : [];

  useListKeyNav(items, selectedCas, onSelect);

  function create() {
    const name = newName.trim();
    if (!name) return;
    createCollection(name, newEmoji);
    setCreating(false);
    setNewName("");
    setNewEmoji("🧪");
  }

  if (!activeId || !activeCol) {
    return (
      <div className="list-pane">
        <div className="pane-header">
          <span className="pane-header__title">Collections</span>
          <button
            className="pane-header__action"
            title="New collection"
            onClick={() => setCreating(true)}
          >
            ＋
          </button>
        </div>
        <div className="list-scroll">
          {collections.length === 0 ? (
            <div className="state-msg">
              <p className="state-msg__title">No collections yet</p>
              <p>Group chemicals by project or job site. Each collection can be exported as a single PDF or CSV report.</p>
              <div className="state-msg__cta">
                <button
                  className="state-msg__cta-btn"
                  onClick={() => setCreating(true)}
                >
                  Create your first collection
                </button>
              </div>
            </div>
          ) : (
            collections.map((col) => (
              <button
                key={col.id}
                className="collection-row"
                onClick={() => { setActiveId(col.id); onSelect(null); }}
              >
                <span className="collection-row__emoji">{col.emoji}</span>
                <span className="collection-row__main">
                  <span className="collection-row__name">{col.name}</span>
                  <span className="collection-row__count">{col.items.length} chemicals</span>
                </span>
                <span className="collection-row__chevron">›</span>
              </button>
            ))
          )}
        </div>

        {creating && (
          <Modal
            title="New Collection"
            onClose={() => setCreating(false)}
            footer={
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn" onClick={() => setCreating(false)}>Cancel</button>
                <button className="btn btn--primary" onClick={create}>Create</button>
              </div>
            }
          >
            <label className="field-label">Emoji</label>
            <input
              className="text-input"
              value={newEmoji}
              onChange={(e) => setNewEmoji(e.target.value)}
              maxLength={2}
              style={{ width: 60 }}
            />
            <label className="field-label">Name</label>
            <input
              className="text-input"
              placeholder="e.g. Lab safety chemicals"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") create(); }}
            />
          </Modal>
        )}
      </div>
    );
  }

  return (
    <div className="list-pane">
      <div className="pane-header pane-header--detail">
        <button className="back-btn" onClick={() => { setActiveId(null); onSelect(null); }}>‹</button>
        <span className="collection-head__emoji">{activeCol.emoji}</span>
        <span className="pane-header__title">{activeCol.name}</span>
        <span className="pane-header__count">{activeCol.items.length}</span>
        <button
          className="pane-header__action pane-header__action--text"
          onClick={exportPdf}
          disabled={exporting !== null || activeCol.items.length === 0}
          title="Export PDF (⌘E)"
        >
          {exporting === "pdf" ? "…" : "PDF"}
        </button>
        <button
          className="pane-header__action pane-header__action--text"
          onClick={exportCsv}
          disabled={exporting !== null || activeCol.items.length === 0}
          title="Export CSV (⌘⇧E)"
        >
          {exporting === "csv" ? "…" : "CSV"}
        </button>
        <button
          className="pane-header__action pane-header__action--text"
          onClick={() => deleteCollection(activeCol.id)}
          title="Delete collection"
        >
          Delete
        </button>
      </div>
      <div className="list-scroll">
        {activeCol.items.length === 0 ? (
          <div className="state-msg">
            <p className="state-msg__title">Empty collection</p>
            <p>Open a chemical's detail panel and press <kbd>＋</kbd> to add it here.</p>
            <p className="state-msg__hint">Once you have a few chemicals, export the whole set with <kbd>⌘E</kbd> (PDF) or <kbd>⌘⇧E</kbd> (CSV).</p>
          </div>
        ) : (
          items.map((item) => (
            <ChemicalRow
              key={item.casNumber}
              item={item}
              selected={item.casNumber === selectedCas}
              favorite={isFavorite(item.casNumber)}
              onSelect={() => onSelect(item.casNumber)}
              onToggleFavorite={() => {
                if (isFavorite(item.casNumber)) {
                  removeFavorite(item.casNumber);
                } else {
                  addFavorite({ casNumber: item.casNumber, name: item.name, formula: item.formula, welLtel: null, notations: item.notations, addedAt: Date.now() });
                }
              }}
            />
          ))
        )}
      </div>
    </div>
  );
}
