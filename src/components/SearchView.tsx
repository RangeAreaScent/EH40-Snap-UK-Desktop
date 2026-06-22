import { useEffect, useMemo, useRef, useState } from "react";
import { listCarcinogens, searchChemicals } from "../api";
import { useListKeyNav } from "../hooks/useListKeyNav";
import { useAppData } from "../state";
import type { ChemicalSummary } from "../types";
import { ChemicalRow } from "./ChemicalRow";

interface Props {
  selectedCas: string | null;
  onSelect: (casNumber: string | null) => void;
}

const EMPTY_SUMMARY: Omit<ChemicalSummary, "casNumber" | "name"> = {
  synonyms: null,
  formula: null,
  welLtelPpm: null,
  welLtelMgM3: null,
  welStelPpm: null,
  welStelMgM3: null,
  notations: null,
};

export function SearchView({ selectedCas, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChemicalSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "carcinogens">("all");
  const [carcinogens, setCarcinogens] = useState<ChemicalSummary[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const { isFavorite, addFavorite, removeFavorite, recents, clearRecents } = useAppData();

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    if (filterMode !== "carcinogens" || carcinogens.length > 0) return;
    listCarcinogens().then(setCarcinogens).catch(() => {});
  }, [filterMode, carcinogens.length]);

  useEffect(() => {
    function onBrowse() { setFilterMode("carcinogens"); }
    window.addEventListener("eh40:browse-carcinogens", onBrowse);
    return () => window.removeEventListener("eh40:browse-carcinogens", onBrowse);
  }, []);

  const runId = useRef(0);
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const id = ++runId.current;
    const timer = setTimeout(() => {
      searchChemicals(trimmed)
        .then((res) => {
          if (id !== runId.current) return;
          setResults(res);
          setError(null);
        })
        .catch((e) => {
          if (id !== runId.current) return;
          setError(String(e));
          setResults([]);
        })
        .finally(() => {
          if (id === runId.current) setLoading(false);
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const trimmed = query.trim();

  const [stableRecents, setStableRecents] = useState<ChemicalSummary[]>([]);
  useEffect(() => {
    setStableRecents((prev) => {
      const recentsAsSummary: ChemicalSummary[] = recents.map((cas) => ({
        casNumber: cas,
        name: "",
        ...EMPTY_SUMMARY,
      }));
      if (prev.length !== recents.length) return recentsAsSummary;
      const prevSet = new Set(prev.map((r) => r.casNumber));
      const hasNew = recents.some((c) => !prevSet.has(c));
      return hasNew ? recentsAsSummary : prev;
    });
  }, [recents]);

  const navItems = useMemo<{ casNumber: string }[]>(() => {
    if (filterMode === "carcinogens") return carcinogens;
    return trimmed ? results : stableRecents.map((r) => ({ casNumber: r.casNumber }));
  }, [filterMode, carcinogens, trimmed, results, stableRecents]);
  useListKeyNav(navItems, selectedCas, (cas) => onSelect(cas));

  function favItem(item: ChemicalSummary) {
    return { casNumber: item.casNumber, name: item.name, formula: item.formula, welLtel: null, notations: item.notations, addedAt: Date.now() };
  }

  return (
    <div className="list-pane">
      <div className="search-bar">
        <span className="search-bar__icon">⌕</span>
        <input
          ref={inputRef}
          className="search-bar__input"
          placeholder="Search by name, CAS number, or synonym…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
        {query && (
          <button className="search-bar__clear" onClick={() => setQuery("")} title="Clear">
            ✕
          </button>
        )}
      </div>

      <div className="browse-filter">
        <button
          className={`browse-filter__btn${filterMode === "all" ? " browse-filter__btn--on" : ""}`}
          onClick={() => setFilterMode("all")}
        >
          All
        </button>
        <button
          className={`browse-filter__btn${filterMode === "carcinogens" ? " browse-filter__btn--on-ca" : ""}`}
          onClick={() => setFilterMode("carcinogens")}
        >
          Carcinogens
        </button>
      </div>

      {filterMode === "carcinogens" && (
        <div className="list-scroll">
          {carcinogens.length === 0 ? (
            <div className="state-msg"><p>Loading…</p></div>
          ) : (
            carcinogens.map((item) => (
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
                    addFavorite(favItem(item));
                  }
                }}
              />
            ))
          )}
        </div>
      )}

      {filterMode === "all" && trimmed && results.length > 0 && (
        <div className="sort-bar">
          <span className="sort-bar__label">
            {results.length} result{results.length === 1 ? "" : "s"}
          </span>
        </div>
      )}

      {filterMode === "all" && <div className="list-scroll">
        {error && <div className="state-msg state-msg--error">{error}</div>}

        {!error && !trimmed && (
          <>
            {recents.length === 0 ? (
              <div className="state-msg">
                <p className="state-msg__title">Search EH40 chemicals</p>
                <p>Try a name (e.g. "benzene", "acetone"),</p>
                <p>a CAS number (e.g. "71-43-2"),</p>
                <p>or an abbreviation (e.g. "wel", "ltel").</p>
              </div>
            ) : (
              <>
                <div className="recent-head">
                  <span className="recent-head__title">Recent</span>
                  <button
                    className="recent-head__action"
                    onClick={() => { clearRecents(); onSelect(null); }}
                    title="Clear recents"
                  >
                    Clear
                  </button>
                </div>
                {recents.map((cas) => {
                  const item = results.find((r) => r.casNumber === cas) ?? {
                    casNumber: cas,
                    name: cas,
                    ...EMPTY_SUMMARY,
                  };
                  return (
                    <ChemicalRow
                      key={cas}
                      item={item}
                      selected={cas === selectedCas}
                      favorite={isFavorite(cas)}
                      onSelect={() => onSelect(cas)}
                      onToggleFavorite={() => {
                        if (isFavorite(cas)) {
                          removeFavorite(cas);
                        } else {
                          addFavorite(favItem(item));
                        }
                      }}
                    />
                  );
                })}
              </>
            )}
          </>
        )}

        {!error && trimmed && !loading && results.length === 0 && (
          <div className="state-msg">
            <p className="state-msg__title">No results</p>
            <p>No chemicals match "{trimmed}".</p>
          </div>
        )}

        {results.map((item) => (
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
                addFavorite(favItem(item));
              }
            }}
          />
        ))}
      </div>}
    </div>
  );
}
