import { useState } from "react";
import { useAppData } from "../state";
import type { CollectionItem } from "../types";
import { Modal } from "./Modal";
import { showToast } from "./Toaster";

interface Props {
  item: CollectionItem;
  onClose: () => void;
}

export function AddToCollectionModal({ item, onClose }: Props) {
  const { collections, addToCollection, isInCollection, createCollection } = useAppData();
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  function add(collectionId: string) {
    addToCollection(collectionId, item);
    showToast("Added to collection");
    onClose();
  }

  function create() {
    const name = newName.trim();
    if (!name) return;
    const col = createCollection(name, "🧪");
    addToCollection(col.id, item);
    showToast(`Added to "${name}"`);
    onClose();
  }

  return (
    <Modal
      title="Add to Collection"
      onClose={onClose}
      footer={
        creating ? (
          <div style={{ display: "flex", gap: 8, width: "100%" }}>
            <input
              className="text-input"
              placeholder="Collection name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") create(); }}
              style={{ flex: 1 }}
            />
            <button className="btn btn--primary" onClick={create}>Create</button>
          </div>
        ) : (
          <button className="btn btn--block" onClick={() => setCreating(true)}>
            ＋ New collection
          </button>
        )
      }
    >
      {collections.length === 0 && !creating ? (
        <p className="modal-empty">No collections yet. Create one below.</p>
      ) : (
        <div className="pick-list pick-list--tall">
          {collections.map((col) => {
            const already = isInCollection(col.id, item.casNumber);
            return (
              <button
                key={col.id}
                className="pick-row"
                disabled={already}
                onClick={() => add(col.id)}
              >
                <span className="pick-row__emoji">{col.emoji}</span>
                <span className="pick-row__name">{col.name}</span>
                <span className="pick-row__count">{col.items.length}</span>
                {already && <span className="pick-row__check">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
