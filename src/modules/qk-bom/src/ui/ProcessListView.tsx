"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, SectionCard } from "@nimasu/ui";
import { Workflow, Plus, Trash2 } from "lucide-react";
import type { ProcessRow, MachineOption } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

interface StepDraft { name: string; machineRefId: string; setupMins: string; runMinsPerUnit: string; }

function ProcessForm({ machines }: { machines: MachineOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState<StepDraft[]>([{ name: "", machineRefId: "", setupMins: "0", runMinsPerUnit: "0" }]);

  function reset() {
    setCode(""); setName(""); setDescription("");
    setSteps([{ name: "", machineRefId: "", setupMins: "0", runMinsPerUnit: "0" }]); setError(null);
  }
  function updateStep(i: number, patch: Partial<StepDraft>) {
    setSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code || !name) { setError("Code and name are required"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/bom/processes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code, name, description: description || null,
          steps: steps.filter((s) => s.name).map((s) => ({
            name: s.name,
            machineRefId: s.machineRefId || null,
            setupMins: Number(s.setupMins) || 0,
            runMinsPerUnit: s.runMinsPerUnit,
          })),
        }),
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
      <DialogTrigger asChild><Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" data-track="bom:new-process"><Plus className="h-3.5 w-3.5 mr-1.5" /> Process</Button></DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>New Process / Routing</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Code *</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. CNC-TURN" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Name *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-foreground">Steps</label>
              <Button type="button" variant="outline" size="sm" onClick={() => setSteps((p) => [...p, { name: "", machineRefId: "", setupMins: "0", runMinsPerUnit: "0" }])}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Add
              </Button>
            </div>
            <div className="space-y-2">
              {steps.map((s, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_80px_90px_auto] gap-2 items-center">
                  <input value={s.name} onChange={(e) => updateStep(i, { name: e.target.value })} placeholder={`Step ${i + 1}`} className={inputClass} />
                  <select value={s.machineRefId} onChange={(e) => updateStep(i, { machineRefId: e.target.value })} className={inputClass}>
                    <option value="">— Machine —</option>
                    {machines.map((m) => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}
                  </select>
                  <input type="number" value={s.setupMins} onChange={(e) => updateStep(i, { setupMins: e.target.value })} placeholder="Setup" className={inputClass} />
                  <input type="number" step="any" value={s.runMinsPerUnit} onChange={(e) => updateStep(i, { runMinsPerUnit: e.target.value })} placeholder="Run/unit" className={inputClass} />
                  <button type="button" onClick={() => setSteps((p) => p.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-rose-600 p-1.5" aria-label="Remove step">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Create Process"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProcessListView({
  processes,
  machines,
  canManage,
}: {
  processes: ProcessRow[];
  machines: MachineOption[];
  canManage: boolean;
}) {
  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary mb-1">
            <Workflow className="h-3.5 w-3.5" /> Engineering & Supply
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Processes</h1>
          <p className="text-muted-foreground mt-1 text-sm">Routing steps that BoMs link to.</p>
        </div>
        {canManage && <ProcessForm machines={machines} />}
      </div>

      <SectionCard title="All Processes" icon={Workflow}>
        {processes.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No processes yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Description</th>
                  <th className="py-2 pr-4 text-right">Steps</th>
                </tr>
              </thead>
              <tbody>
                {processes.map((p) => (
                  <tr key={p.id} className="border-b border-border/30">
                    <td className="py-2.5 pr-4 font-mono text-xs">{p.code}</td>
                    <td className="py-2.5 pr-4">{p.name}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{p.description ?? "—"}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{p.stepCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

