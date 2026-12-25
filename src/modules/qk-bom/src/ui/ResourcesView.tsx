"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, SectionCard } from "@nimasu/ui";
import { Wrench, HardDrive, Plus } from "lucide-react";
import type { MachineRow, ToolRow } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

function CreateResourceDialog({
  title,
  endpoint,
  trigger,
  withLocation,
}: {
  title: string;
  endpoint: string;
  trigger: React.ReactNode;
  withLocation?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

  function reset() { setCode(""); setName(""); setLocation(""); setError(null); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code || !name) { setError("Code and name are required"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withLocation ? { code, name, location: location || null } : { code, name }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Create failed");
      reset(); setOpen(false); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Code *</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Name *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
          </div>
          {withLocation && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Location</label>
              <input value={location} onChange={(e) => setLocation(e.target.value)} className={inputClass} />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Create"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResourceTable({ rows, extraCol }: { rows: { id: string; code: string; name: string; active: boolean; location?: string | null }[]; extraCol?: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground py-8 text-center">None yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-4">Code</th>
            <th className="py-2 pr-4">Name</th>
            {extraCol && <th className="py-2 pr-4">{extraCol}</th>}
            <th className="py-2 pr-4">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-border/30">
              <td className="py-2.5 pr-4 font-mono text-xs">{r.code}</td>
              <td className="py-2.5 pr-4">{r.name}</td>
              {extraCol && <td className="py-2.5 pr-4 text-muted-foreground">{r.location ?? "—"}</td>}
              <td className="py-2.5 pr-4">{r.active ? "Active" : "Inactive"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResourcesView({
  machines,
  tools,
  canManage,
}: {
  machines: MachineRow[];
  tools: ToolRow[];
  canManage: boolean;
}) {
  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary mb-1">
          <Wrench className="h-3.5 w-3.5" /> Engineering & Supply
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Machines &amp; tools</h1>
        <p className="text-muted-foreground mt-1 text-sm">Light setup for routing. Full machine lifecycle arrives in a later phase.</p>
      </div>

      <div className="space-y-6">
        <SectionCard
          title="Machines"
          icon={HardDrive}
          headerRight={canManage ? <CreateResourceDialog title="New Machine" endpoint="/api/qk/bom/machines" withLocation trigger={<Button variant="outline" size="sm" data-track="bom:add-machine"><Plus className="h-3.5 w-3.5 mr-1" /> Add machine</Button>} /> : undefined}
        >
          <ResourceTable rows={machines} extraCol="Location" />
        </SectionCard>

        <SectionCard
          title="Tools"
          icon={Wrench}
          headerRight={canManage ? <CreateResourceDialog title="New Tool" endpoint="/api/qk/bom/tools" trigger={<Button variant="outline" size="sm" data-track="bom:add-tool"><Plus className="h-3.5 w-3.5 mr-1" /> Add tool</Button>} /> : undefined}
        >
          <ResourceTable rows={tools} />
        </SectionCard>
      </div>
    </div>
  );
}

