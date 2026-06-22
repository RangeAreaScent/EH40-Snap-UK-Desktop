import { Command } from "cmdk";
import { useEffect, useState } from "react";
import { searchChemicals } from "../api";
import { useAppData } from "../state";
import type { ChemicalSummary } from "../types";

type Tab = "search" | "compare" | "twa" | "convert" | "sds" | "favorites" | "collections" | "settings";

interface Props {
  open: boolean;
  onClose: () => void;
  onJumpToCas: (casNumber: string) => void;
  onJumpToTab: (tab: Tab) => void;
}

export function CommandPalette({ open, onClose, onJumpToCas, onJumpToTab }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChemicalSummary[]>([]);
  const { recents, favorites } = useAppData();

  useEffect(() => { if (!open) setQuery(""); }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults([]); return; }
    let active = true;
    const t = setTimeout(() => {
      searchChemicals(q, 5)
        .then((r) => { if (active) setResults(r); })
        .catch(() => { if (active) setResults([]); });
    }, 150);
    return () => { active = false; clearTimeout(t); };
  }, [query]);

  if (!open) return null;

  const trimmed = query.trim();
  const showIdle = trimmed.length === 0;
  const showChems = trimmed.length >= 2 && results.length > 0;

  function jumpCas(cas: string) { onJumpToCas(cas); onClose(); }
  function jumpTab(tab: Tab) { onJumpToTab(tab); onClose(); }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={(o) => { if (!o) onClose(); }}
      label="Command palette"
      className="cmdk-root"
    >
      <Command.Input
        placeholder="Search chemicals, commands, or actions…"
        value={query}
        onValueChange={setQuery}
        className="cmdk-input"
        autoFocus
      />
      <Command.List className="cmdk-list">
        <Command.Empty className="cmdk-empty">No matches</Command.Empty>

        {showChems && (
          <Command.Group heading="Chemicals" className="cmdk-group">
            {results.map((r) => (
              <Command.Item
                key={r.casNumber}
                value={`${r.casNumber} ${r.name}`}
                onSelect={() => jumpCas(r.casNumber)}
                className="cmdk-item"
              >
                <span className="cmdk-item__code">{r.casNumber}</span>
                <span className="cmdk-item__desc">{r.name}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {showIdle && recents.length > 0 && (
          <Command.Group heading="Recent" className="cmdk-group">
            {recents.slice(0, 3).map((cas) => (
              <Command.Item
                key={`recent-${cas}`}
                value={`recent ${cas}`}
                onSelect={() => jumpCas(cas)}
                className="cmdk-item"
              >
                <span className="cmdk-item__icon">⏱</span>
                <span className="cmdk-item__label">{cas}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {showIdle && favorites.length > 0 && (
          <Command.Group heading="Favorites" className="cmdk-group">
            {favorites.slice(0, 3).map((f) => (
              <Command.Item
                key={`fav-${f.casNumber}`}
                value={`favorite ${f.casNumber} ${f.name}`}
                onSelect={() => jumpCas(f.casNumber)}
                className="cmdk-item"
              >
                <span className="cmdk-item__icon">★</span>
                <span className="cmdk-item__code">{f.casNumber}</span>
                <span className="cmdk-item__desc">{f.name}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        <Command.Group heading="Go to" className="cmdk-group">
          {([
            ["search", "⌕", "Search", "⌘1"],
            ["compare", "⇄", "Compare", "⌘2"],
            ["twa", "∑", "TWA Calculator", "⌘3"],
            ["convert", "⇌", "Unit Converter", "⌘4"],
            ["sds", "📋", "SDS Writer", "⌘5"],
            ["favorites", "★", "Favorites", "⌘6"],
            ["collections", "🗂", "Collections", "⌘7"],
            ["settings", "⚙", "Settings", "⌘,"],
          ] as const).map(([tab, icon, label, hint]) => (
            <Command.Item
              key={tab}
              value={`go to ${label.toLowerCase()}`}
              onSelect={() => jumpTab(tab)}
              className="cmdk-item"
            >
              <span className="cmdk-item__icon">{icon}</span>
              <span className="cmdk-item__label">{label}</span>
              <span className="cmdk-item__hint">{hint}</span>
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
