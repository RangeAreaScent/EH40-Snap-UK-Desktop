import type { ChemicalSummary } from "../types";

interface Props {
  item: ChemicalSummary;
  selected: boolean;
  favorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
}

function notationBadges(notations: string | null) {
  if (!notations) return null;
  try {
    const arr: string[] = JSON.parse(notations);
    return arr.map((n) => (
      <span key={n} className={`badge ${n.toLowerCase() === "carc" ? "badge--ca" : "badge--nota"}`}>{n}</span>
    ));
  } catch { return null; }
}

export function ChemicalRow({ item, selected, favorite, onSelect, onToggleFavorite }: Props) {
  return (
    <div
      className={`code-row${selected ? " code-row--selected" : ""}`}
      data-cas={item.casNumber}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); }
      }}
    >
      <div className="code-row__main">
        <div className="code-row__top">
          <span className="code-row__code">{item.casNumber}</span>
          {notationBadges(item.notations)}
        </div>
        <div className="code-row__desc">{item.name}</div>
        {item.formula && (
          <div className="code-row__meta">{item.formula}</div>
        )}
      </div>
      <button
        className={`star-btn${favorite ? " star-btn--on" : ""}`}
        title={favorite ? "Remove from favorites" : "Add to favorites"}
        onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }}
      >
        {favorite ? "★" : "☆"}
      </button>
    </div>
  );
}
