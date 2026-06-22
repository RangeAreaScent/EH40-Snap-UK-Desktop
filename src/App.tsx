import { useCallback, useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getChemicalDetail } from "./api";
import "./styles.css";
import { ChemicalDetailView } from "./components/ChemicalDetailView";
import { CollectionsView } from "./components/CollectionsView";
import { CommandPalette } from "./components/CommandPalette";
import { CompareView } from "./components/CompareView";
import { FavoritesView } from "./components/FavoritesView";
import { SDSView } from "./components/SDSView";
import { SearchView } from "./components/SearchView";
import { SettingsView } from "./components/SettingsView";
import { Splitter } from "./components/Splitter";
import { StatusBar } from "./components/StatusBar";
import { TWACalculatorView } from "./components/TWACalculatorView";
import { showToast, Toaster } from "./components/Toaster";
import { UnitConverterView } from "./components/UnitConverterView";
import { AppDataProvider, useAppData } from "./state";
import { SettingsProvider } from "./settings";

type Tab = "search" | "compare" | "twa" | "convert" | "sds" | "favorites" | "collections" | "settings";

function App() {
  return (
    <SettingsProvider>
      <AppDataProvider>
        <AppShell />
      </AppDataProvider>
    </SettingsProvider>
  );
}

const NARROW_PX = 900;

function useIsNarrow(): boolean {
  const [narrow, setNarrow] = useState(
    () => typeof window !== "undefined" && window.innerWidth < NARROW_PX,
  );
  useEffect(() => {
    function onResize() { setNarrow(window.innerWidth < NARROW_PX); }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return narrow;
}

function AppShell() {
  const [tab, setTab] = useState<Tab>("search");
  const [selectedCas, setSelectedCas] = useState<string | null>(null);
  const [twaPrefill, setTwaPrefill] = useState<string | null>(null);
  const [convertPrefill, setConvertPrefill] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const isNarrow = useIsNarrow();
  const [narrowDetailOpen, setNarrowDetailOpen] = useState(false);
  const { isFavorite, removeFavorite, compareSlots, setCompareSlot } = useAppData();

  // Global keyboard shortcuts
  useEffect(() => {
    async function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const inEditable = tag === "input" || tag === "textarea";

      if (key === "k") { e.preventDefault(); setPaletteOpen((o) => !o); return; }
      if (key === "f") { e.preventDefault(); setTab("search"); return; }
      if (e.key === "1") { e.preventDefault(); setTab("search"); return; }
      if (e.key === "2") { e.preventDefault(); setTab("compare"); return; }
      if (e.key === "3") { e.preventDefault(); setTab("twa"); return; }
      if (e.key === "4") { e.preventDefault(); setTab("convert"); return; }
      if (e.key === "5") { e.preventDefault(); setTab("sds"); return; }
      if (e.key === "6") { e.preventDefault(); setTab("favorites"); return; }
      if (e.key === "7") { e.preventDefault(); setTab("collections"); return; }
      if (e.key === ",") { e.preventDefault(); setTab("settings"); return; }

      if (inEditable || !selectedCas) return;

      if (key === "c" && e.shiftKey) {
        e.preventDefault();
        try { await navigator.clipboard.writeText(selectedCas); showToast(`Copied ${selectedCas}`); }
        catch { showToast("Copy failed"); }
      }
      if (key === "d") {
        e.preventDefault();
        if (isFavorite(selectedCas)) { removeFavorite(selectedCas); showToast("Removed from favorites"); }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedCas, isFavorite, removeFavorite]);

  function openTwa(casNumber: string) {
    setTwaPrefill(casNumber);
    setTab("twa");
  }

  function openConvert(casNumber: string) {
    setConvertPrefill(casNumber);
    setTab("convert");
  }

  async function openCompare(casNumber: string) {
    setTab("compare");
    // Find the first empty slot (up to 4)
    const emptyIdx = compareSlots.findIndex((s) => s.casNumber === null);
    const targetIdx = emptyIdx >= 0 ? emptyIdx : 0; // fill slot 0 if all occupied
    try {
      const detail = await getChemicalDetail(casNumber);
      if (detail) setCompareSlot(targetIdx, { casNumber, detail });
    } catch { /* ignore */ }
  }

  const handleSelect = useCallback((cas: string | null) => {
    setSelectedCas(cas);
    if (cas !== null) setNarrowDetailOpen(true);
  }, []);

  useEffect(() => { setNarrowDetailOpen(false); }, [tab]);

  // Menu events — register once at mount; read selectedCas via ref
  const selectedCasRef = useRef(selectedCas);
  useEffect(() => { selectedCasRef.current = selectedCas; }, [selectedCas]);

  useEffect(() => {
    const unlistens: Array<Promise<() => void>> = [];
    function on(id: string, fn: () => void) {
      unlistens.push(listen(`menu:${id}`, fn));
    }

    on("file_new_search", () => {
      setTab("search");
      setTimeout(() => (document.querySelector(".search-bar__input") as HTMLInputElement | null)?.focus(), 0);
    });
    on("file_command_palette", () => setPaletteOpen(true));
    on("file_export_collection", () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", metaKey: true }));
    });
    on("file_export_collection_csv", () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", metaKey: true, shiftKey: true }));
    });
    on("file_export_compare", () => {
      setTab("compare");
      setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", metaKey: true })), 0);
    });
    on("file_export_compare_csv", () => {
      setTab("compare");
      setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", metaKey: true, shiftKey: true })), 0);
    });
    on("file_export_twa", () => {
      setTab("twa");
      setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", metaKey: true, shiftKey: true })), 0);
    });
    on("file_export_sds", () => {
      setTab("sds");
      setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", metaKey: true, shiftKey: true })), 0);
    });
    on("edit_copy_cas", () => {
      const cas = selectedCasRef.current;
      if (!cas) return;
      navigator.clipboard.writeText(cas).then(() => showToast(`Copied ${cas}`)).catch(() => showToast("Copy failed"));
    });
    on("edit_find", () => {
      setTab("search");
      setTimeout(() => (document.querySelector(".search-bar__input") as HTMLInputElement | null)?.focus(), 0);
    });
    on("view_tab_search", () => setTab("search"));
    on("view_tab_compare", () => setTab("compare"));
    on("view_tab_twa", () => setTab("twa"));
    on("view_tab_convert", () => setTab("convert"));
    on("view_tab_sds", () => setTab("sds"));
    on("view_tab_favorites", () => setTab("favorites"));
    on("view_tab_collections", () => setTab("collections"));
    on("view_tab_settings", () => setTab("settings"));
    on("view_reset_splitter", () => {
      localStorage.removeItem("snap.listWidth");
      document.documentElement.style.setProperty("--list-width", "380px");
      showToast("Splitter reset");
    });
    on("view_show_carcinogens", () => {
      setTab("search");
      setTimeout(() => window.dispatchEvent(new CustomEvent("eh40:browse-carcinogens")), 50);
    });
    on("help_how_to_use", () => {
      setTab("settings");
      setTimeout(() => {
        document.getElementById("settings-how-to-use")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    });
    on("help_database_details", () => {
      setTab("settings");
      setTimeout(() => {
        document.getElementById("settings-about")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    });
    on("edit_copy_name", () => {
      const cas = selectedCasRef.current;
      if (!cas) return;
      getChemicalDetail(cas).then((detail) => {
        if (!detail) return;
        navigator.clipboard.writeText(detail.name)
          .then(() => showToast(`Copied: ${detail.name}`))
          .catch(() => showToast("Copy failed"));
      }).catch(() => {});
    });

    return () => { unlistens.forEach((p) => p.then((fn) => fn()).catch(() => {})); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Esc: close palette → close narrow overlay → focus search
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (paletteOpen) return;
      if (isNarrow && narrowDetailOpen) { setNarrowDetailOpen(false); return; }
      if (tab === "search") {
        const active = document.activeElement as HTMLElement | null;
        const tag = active?.tagName?.toLowerCase();
        if (tag === "input" || tag === "textarea") return;
        (document.querySelector(".search-bar__input") as HTMLInputElement | null)?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isNarrow, narrowDetailOpen, paletteOpen, tab]);

  const hasList = tab === "search" || tab === "favorites" || tab === "collections";

  return (
    <div className="app">
      <div className="app__main">
        <nav className="rail">
          <div className="rail__brand">EH40<br />Snap</div>
          <RailTab label="Search"      icon="⌕" active={tab === "search"}      onClick={() => setTab("search")} />
          <RailTab label="Compare"     icon="⇄" active={tab === "compare"}     onClick={() => setTab("compare")} />
          <RailTab label="TWA"         icon="∑" active={tab === "twa"}         onClick={() => setTab("twa")} />
          <RailTab label="Convert"     icon="⇌" active={tab === "convert"}     onClick={() => setTab("convert")} />
          <RailTab label="SDS"         icon="📋" active={tab === "sds"}        onClick={() => setTab("sds")} />
          <RailTab label="Favorites"   icon="★" active={tab === "favorites"}   onClick={() => setTab("favorites")} />
          <RailTab label="Collections" icon="🗂" active={tab === "collections"} onClick={() => setTab("collections")} />
          <div className="rail__spacer" />
          <RailTab label="Settings"    icon="⚙" active={tab === "settings"}    onClick={() => setTab("settings")} />
        </nav>

        <main
          className={[
            "content",
            isNarrow ? "content--narrow" : "",
            isNarrow && narrowDetailOpen ? "content--detail-overlay" : "",
          ].filter(Boolean).join(" ")}
        >
          {tab === "twa"      && <TWACalculatorView initialCas={twaPrefill} />}
          {tab === "convert"  && <UnitConverterView initialCas={convertPrefill} />}
          {tab === "compare"  && <CompareView />}
          {tab === "sds"      && <SDSView />}
          {tab === "settings" && <SettingsView />}

          {hasList && (
            <>
              {tab === "search"      && <SearchView      selectedCas={selectedCas} onSelect={handleSelect} />}
              {tab === "favorites"   && <FavoritesView   selectedCas={selectedCas} onSelect={handleSelect} />}
              {tab === "collections" && <CollectionsView selectedCas={selectedCas} onSelect={handleSelect} />}

              {!isNarrow && <Splitter />}
              <ChemicalDetailView
                casNumber={selectedCas}
                onTwa={openTwa}
                onCompare={openCompare}
                onConvert={openConvert}
                onClose={isNarrow ? () => setNarrowDetailOpen(false) : undefined}
              />
            </>
          )}
        </main>
      </div>

      <StatusBar />
      <Toaster />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onJumpToCas={(cas) => { setTab("search"); setSelectedCas(cas); setNarrowDetailOpen(true); }}
        onJumpToTab={(t) => setTab(t)}
      />
    </div>
  );
}

function RailTab({
  label, icon, active, onClick,
}: {
  label: string; icon: string; active: boolean; onClick: () => void;
}) {
  return (
    <button className={`rail__tab${active ? " rail__tab--active" : ""}`} onClick={onClick} title={label}>
      <span className="rail__icon">{icon}</span>
      <span className="rail__label">{label}</span>
    </button>
  );
}

export default App;
