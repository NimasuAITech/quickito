"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, Trash2, Warehouse } from "lucide-react";

export interface WarehouseItem {
  id: string;
  code: string;
  name: string;
  location: string | null;
  isDefault: boolean;
}

export function WarehousesSettings({
  initialWarehouses,
  isAdmin,
}: {
  initialWarehouses: WarehouseItem[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<WarehouseItem[]>(initialWarehouses);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newDefault, setNewDefault] = useState(false);
  const [adding, setAdding] = useState(false);

  function updateRow(id: string, patch: Partial<WarehouseItem>) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id === id) return { ...r, ...patch };
        if (patch.isDefault) return { ...r, isDefault: false };
        return r;
      })
    );
    setSavedId(null);
  }

  async function saveRow(row: WarehouseItem) {
    setError(null);
    setSavingId(row.id);
    setSavedId(null);
    try {
      const res = await fetch("/api/qk/settings/warehouses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row),
      });
      const json = (await res.json()) as { warehouse?: WarehouseItem; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to update warehouse");
        return;
      }
      if (json.warehouse) {
        setRows((prev) => prev.map((r) => (r.id === row.id ? json.warehouse! : r)));
      }
      setSavedId(row.id);
      router.refresh();
    } catch {
      setError("Failed to update warehouse");
    } finally {
      setSavingId(null);
    }
  }

  async function deleteRow(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/qk/settings/warehouses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to delete warehouse");
        return;
      }
      setRows((prev) => prev.filter((r) => r.id !== id));
      router.refresh();
    } catch {
      setError("Failed to delete warehouse");
    }
  }

  async function addWarehouse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!newCode.trim() || !newName.trim()) {
      setError("Warehouse code and name are required");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch("/api/qk/settings/warehouses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode.trim().toUpperCase(),
          name: newName.trim(),
          location: newLocation.trim() || null,
          isDefault: newDefault,
        }),
      });
      const json = (await res.json()) as { warehouse?: WarehouseItem; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to add warehouse");
        return;
      }
      if (json.warehouse) {
        setRows((prev) => [
          ...(newDefault ? prev.map((r) => ({ ...r, isDefault: false })) : prev),
          json.warehouse!,
        ]);
      }
      setNewCode("");
      setNewName("");
      setNewLocation("");
      setNewDefault(false);
      router.refresh();
    } catch {
      setError("Failed to add warehouse");
    } finally {
      setAdding(false);
    }
  }

  return (
    <section id="warehouses" className="mt-10 pt-8 border-t border-border space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <Warehouse className="h-4 w-4 text-primary" />
          <h3 className="text-base font-semibold text-foreground">Warehouses &amp; Stores</h3>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Configure stock-holding locations (such as Main Store and Finished Goods) used across Inventory, GRN, and Dispatches.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {rows.map((w) => (
          <div
            key={w.id}
            className="rounded-xl border border-border bg-card p-3.5 grid grid-cols-1 sm:grid-cols-[110px_1fr_1fr_auto] gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">Code</label>
              <input
                type="text"
                value={w.code}
                readOnly={!isAdmin}
                onChange={(e) => updateRow(w.id, { code: e.target.value.toUpperCase() })}
                className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-mono uppercase text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">Warehouse Name</label>
              <input
                type="text"
                value={w.name}
                readOnly={!isAdmin}
                onChange={(e) => updateRow(w.id, { name: e.target.value })}
                className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">Location / Bay</label>
              <input
                type="text"
                value={w.location ?? ""}
                readOnly={!isAdmin}
                placeholder="Optional"
                onChange={(e) => updateRow(w.id, { location: e.target.value })}
                className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none mr-1">
                <input
                  type="checkbox"
                  checked={w.isDefault}
                  disabled={!isAdmin}
                  onChange={(e) => updateRow(w.id, { isDefault: e.target.checked })}
                  className="rounded border-border"
                />
                Default
              </label>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    disabled={savingId === w.id}
                    onClick={() => saveRow(w)}
                    className="qk-btn-primary inline-flex items-center gap-1 h-9 px-3 rounded-lg text-xs font-semibold disabled:opacity-60"
                  >
                    {savingId === w.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : savedId === w.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : null}
                    {savedId === w.id ? "Saved" : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRow(w.id)}
                    title="Delete warehouse"
                    className="h-9 w-9 grid place-items-center rounded-lg border border-border bg-card text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {isAdmin && (
        <form
          onSubmit={addWarehouse}
          className="rounded-xl border border-dashed border-border bg-muted/20 p-3.5 grid grid-cols-1 sm:grid-cols-[110px_1fr_1fr_auto] gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">New Code *</label>
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              placeholder="e.g. RM-01"
              className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-mono uppercase text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">New Name *</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Raw Material Store"
              className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">Location</label>
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="e.g. Plant A - Ground Floor"
              className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none mr-1">
              <input
                type="checkbox"
                checked={newDefault}
                onChange={(e) => setNewDefault(e.target.checked)}
                className="rounded border-border"
              />
              Default
            </label>
            <button
              type="submit"
              disabled={adding}
              className="qk-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold disabled:opacity-60"
            >
              {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Add
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
