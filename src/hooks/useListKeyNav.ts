import { useEffect } from "react";

export function useListKeyNav<T extends { casNumber: string }>(
  items: T[],
  selectedCas: string | null,
  onSelect: (casNumber: string) => void,
) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (items.length === 0) return;
      if (document.querySelector("[cmdk-root]")) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const inEditable = tag === "input" || tag === "textarea";

      if (e.key === "ArrowDown") {
        if (inEditable) {
          e.preventDefault();
          target?.blur();
          onSelect(items[0].casNumber);
          return;
        }
        e.preventDefault();
        const idx = items.findIndex((i) => i.casNumber === selectedCas);
        onSelect(items[Math.min(idx < 0 ? 0 : idx + 1, items.length - 1)].casNumber);
      } else if (e.key === "ArrowUp") {
        if (inEditable) return;
        e.preventDefault();
        const idx = items.findIndex((i) => i.casNumber === selectedCas);
        onSelect(items[Math.max(idx <= 0 ? 0 : idx - 1, 0)].casNumber);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, selectedCas, onSelect]);

  useEffect(() => {
    if (!selectedCas) return;
    const el = document.querySelector(`[data-cas="${selectedCas}"]`);
    if (el) (el as HTMLElement).scrollIntoView({ block: "nearest" });
  }, [selectedCas]);
}
