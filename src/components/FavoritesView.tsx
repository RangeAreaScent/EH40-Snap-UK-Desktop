import { useMemo } from "react";
import { useAppData } from "../state";
import type { ChemicalSummary } from "../types";
import { ChemicalRow } from "./ChemicalRow";
import { useListKeyNav } from "../hooks/useListKeyNav";

interface Props {
  selectedCas: string | null;
  onSelect: (casNumber: string | null) => void;
}

export function FavoritesView({ selectedCas, onSelect }: Props) {
  const { favorites, isFavorite, removeFavorite, addFavorite } = useAppData();

  const items = useMemo<ChemicalSummary[]>(
    () =>
      favorites
        .slice()
        .sort((a, b) => b.addedAt - a.addedAt)
        .map((f) => ({
          casNumber: f.casNumber,
          name: f.name,
          synonyms: null,
          formula: f.formula,
          welLtelPpm: null,
          welLtelMgM3: null,
          welStelPpm: null,
          welStelMgM3: null,
          notations: f.notations,
        })),
    [favorites],
  );

  useListKeyNav(items, selectedCas, onSelect);

  return (
    <div className="list-pane">
      <div className="pane-header">
        <span className="pane-header__title">Favorites</span>
        <span className="pane-header__count">{favorites.length}</span>
      </div>
      <div className="list-scroll">
        {favorites.length === 0 ? (
          <div className="state-msg">
            <p className="state-msg__title">No favorites yet</p>
            <p>Star ☆ chemicals from search results or the detail panel to pin them here for quick access.</p>
            <div className="state-msg__cta">
              <button
                className="state-msg__cta-btn"
                onClick={() => {
                  window.dispatchEvent(new KeyboardEvent("keydown", { key: "1", metaKey: true }));
                  setTimeout(() => (document.querySelector(".search-bar__input") as HTMLInputElement | null)?.focus(), 50);
                }}
              >
                Go to Search
              </button>
            </div>
            <p className="state-msg__hint">Shortcut: <kbd>⌘D</kbd> toggles favorite while a chemical is selected.</p>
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
                  if (selectedCas === item.casNumber) onSelect(null);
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
