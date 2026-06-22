import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { storeRead, storeWrite } from "./api";
import type {
  Collection,
  CollectionItem,
  CompareSlot,
  Favorite,
  NoteMap,
  SdsDraft,
} from "./types";

// ── Types ─────────────────────────────────────────────────────────────────────

interface StoredData {
  favorites?: Favorite[];
  recents?: string[];
  notes?: NoteMap;
  collections?: Collection[];
  sdsDrafts?: SdsDraft[];
}

interface AppDataCtx {
  // Favorites
  favorites: Favorite[];
  isFavorite: (casNumber: string) => boolean;
  addFavorite: (fav: Favorite) => void;
  removeFavorite: (casNumber: string) => void;

  // Collections
  collections: Collection[];
  createCollection: (name: string, emoji: string) => Collection;
  deleteCollection: (id: string) => void;
  renameCollection: (id: string, name: string, emoji: string) => void;
  addToCollection: (collectionId: string, item: CollectionItem) => void;
  removeFromCollection: (collectionId: string, casNumber: string) => void;
  isInCollection: (collectionId: string, casNumber: string) => boolean;

  // Recents
  recents: string[];
  pushRecent: (casNumber: string) => void;
  clearRecents: () => void;

  // Notes
  notes: NoteMap;
  setNote: (casNumber: string, text: string) => void;
  deleteNote: (casNumber: string) => void;

  // SDS Drafts
  sdsDrafts: SdsDraft[];
  saveSdsDraft: (draft: SdsDraft) => void;
  deleteSdsDraft: (id: string) => void;

  // Compare
  compareSlots: CompareSlot[];
  setCompareSlot: (index: number, slot: CompareSlot) => void;
  clearCompareSlots: () => void;
}

// ── Context ───────────────────────────────────────────────────────────────────

const AppDataContext = createContext<AppDataCtx | null>(null);

const EMPTY_SLOTS: CompareSlot[] = [
  { casNumber: null, detail: null },
  { casNumber: null, detail: null },
  { casNumber: null, detail: null },
  { casNumber: null, detail: null },
];

const MAX_RECENTS = 30;
const STORE_NAME = "appdata";

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const [notes, setNotes] = useState<NoteMap>({});
  const [sdsDrafts, setSdsDrafts] = useState<SdsDraft[]>([]);
  const [compareSlots, setCompareSlotsState] =
    useState<CompareSlot[]>(EMPTY_SLOTS);

  const loaded = useRef(false);
  const saving = useRef(false);

  // Load from store on mount
  useEffect(() => {
    storeRead<StoredData>(STORE_NAME)
      .then((data) => {
        if (data?.favorites) setFavorites(data.favorites);
        if (data?.collections) setCollections(data.collections);
        if (data?.recents) setRecents(data.recents);
        if (data?.notes) setNotes(data.notes);
        if (data?.sdsDrafts) setSdsDrafts(data.sdsDrafts);
      })
      .catch(console.error)
      .finally(() => {
        loaded.current = true;
      });
  }, []);

  // Auto-save whenever data changes (skip first load)
  useEffect(() => {
    if (!loaded.current || saving.current) return;
    saving.current = true;
    storeWrite(STORE_NAME, {
      favorites,
      collections,
      recents,
      notes,
      sdsDrafts,
    })
      .catch(console.error)
      .finally(() => {
        saving.current = false;
      });
  }, [favorites, collections, recents, notes, sdsDrafts]);

  // ── Favorites ──────────────────────────────────────────────────────────────

  const isFavorite = useCallback(
    (casNumber: string) => favorites.some((f) => f.casNumber === casNumber),
    [favorites]
  );

  const addFavorite = useCallback((fav: Favorite) => {
    setFavorites((prev) => {
      if (prev.some((f) => f.casNumber === fav.casNumber)) return prev;
      return [fav, ...prev];
    });
  }, []);

  const removeFavorite = useCallback((casNumber: string) => {
    setFavorites((prev) => prev.filter((f) => f.casNumber !== casNumber));
  }, []);

  // ── Collections ────────────────────────────────────────────────────────────

  const createCollection = useCallback(
    (name: string, emoji: string): Collection => {
      const col: Collection = {
        id: crypto.randomUUID(),
        name,
        emoji,
        createdAt: Date.now(),
        items: [],
      };
      setCollections((prev) => [col, ...prev]);
      return col;
    },
    []
  );

  const deleteCollection = useCallback((id: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const renameCollection = useCallback(
    (id: string, name: string, emoji: string) => {
      setCollections((prev) =>
        prev.map((c) => (c.id === id ? { ...c, name, emoji } : c))
      );
    },
    []
  );

  const addToCollection = useCallback(
    (collectionId: string, item: CollectionItem) => {
      setCollections((prev) =>
        prev.map((c) => {
          if (c.id !== collectionId) return c;
          if (c.items.some((i) => i.casNumber === item.casNumber)) return c;
          return { ...c, items: [...c.items, item] };
        })
      );
    },
    []
  );

  const removeFromCollection = useCallback(
    (collectionId: string, casNumber: string) => {
      setCollections((prev) =>
        prev.map((c) => {
          if (c.id !== collectionId) return c;
          return { ...c, items: c.items.filter((i) => i.casNumber !== casNumber) };
        })
      );
    },
    []
  );

  const isInCollection = useCallback(
    (collectionId: string, casNumber: string) => {
      const col = collections.find((c) => c.id === collectionId);
      return col ? col.items.some((i) => i.casNumber === casNumber) : false;
    },
    [collections]
  );

  // ── Recents ────────────────────────────────────────────────────────────────

  const pushRecent = useCallback((casNumber: string) => {
    setRecents((prev) => {
      const filtered = prev.filter((c) => c !== casNumber);
      return [casNumber, ...filtered].slice(0, MAX_RECENTS);
    });
  }, []);

  const clearRecents = useCallback(() => setRecents([]), []);

  // ── Notes ──────────────────────────────────────────────────────────────────

  const setNote = useCallback((casNumber: string, text: string) => {
    setNotes((prev) => ({
      ...prev,
      [casNumber]: { text, editedAt: Date.now() },
    }));
  }, []);

  const deleteNote = useCallback((casNumber: string) => {
    setNotes((prev) => {
      const next = { ...prev };
      delete next[casNumber];
      return next;
    });
  }, []);

  // ── SDS Drafts ─────────────────────────────────────────────────────────────

  const saveSdsDraft = useCallback((draft: SdsDraft) => {
    setSdsDrafts((prev) => {
      const existing = prev.findIndex((d) => d.id === draft.id);
      if (existing >= 0) {
        const next = [...prev];
        next[existing] = draft;
        return next;
      }
      return [draft, ...prev];
    });
  }, []);

  const deleteSdsDraft = useCallback((id: string) => {
    setSdsDrafts((prev) => prev.filter((d) => d.id !== id));
  }, []);

  // ── Compare ────────────────────────────────────────────────────────────────

  const setCompareSlot = useCallback(
    (index: number, slot: CompareSlot) => {
      setCompareSlotsState((prev) => {
        const next = [...prev];
        next[index] = slot;
        return next;
      });
    },
    []
  );

  const clearCompareSlots = useCallback(() => {
    setCompareSlotsState(EMPTY_SLOTS.map(() => ({ casNumber: null, detail: null })));
  }, []);

  return (
    <AppDataContext.Provider
      value={{
        favorites,
        isFavorite,
        addFavorite,
        removeFavorite,
        collections,
        createCollection,
        deleteCollection,
        renameCollection,
        addToCollection,
        removeFromCollection,
        isInCollection,
        recents,
        pushRecent,
        clearRecents,
        notes,
        setNote,
        deleteNote,
        sdsDrafts,
        saveSdsDraft,
        deleteSdsDraft,
        compareSlots,
        setCompareSlot,
        clearCompareSlots,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataCtx {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used within AppDataProvider");
  return ctx;
}
