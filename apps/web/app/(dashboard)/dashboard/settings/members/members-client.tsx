"use client";

import { useState, useCallback, useEffect } from "react";
import { Shield, User, Loader2, Plus, X, Pencil, Check, KeyRound, Copy, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

const ROLE_COLOR: Record<string, string> = {
  owner: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-400",
  admin: "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-400",
  member: "bg-muted text-muted-foreground",
};

const QK_ROLE_OPTIONS: { id: string; label: string }[] = [
  { id: "factory_admin", label: "Factory Admin" },
  { id: "production_manager", label: "Production Manager" },
  { id: "sales", label: "Sales" },
  { id: "purchase", label: "Purchase" },
  { id: "store_keeper", label: "Store Keeper" },
  { id: "quality_inspector", label: "Quality Inspector" },
  { id: "operator", label: "Operator" },
];

type Row = {
  membershipId: string;
  role: string;
  joinedAt: string | Date | null;
  userId: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  qkRoles: string[];
};

function QkRolePicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (id: string) => {
    onChange(
      selected.includes(id) ? selected.filter((r) => r !== id) : [...selected, id]
    );
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {QK_ROLE_OPTIONS.map((opt) => {
        const active = selected.includes(opt.id);
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => toggle(opt.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
              active
                ? "bg-primary/15 border-primary/40 text-primary"
                : "bg-background border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {active && <Check className="h-3 w-3" />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function MembersClient({
  initialRows,
  isAdmin,
  currentUserId,
  currentUserRole,
}: {
  initialRows: Row[];
  isAdmin: boolean;
  currentUserId: string;
  currentUserRole: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  useEffect(() => setRows(initialRows), [initialRows]);

  const [updating, setUpdating] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [invitePassword, setInvitePassword] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [inviteQkRoles, setInviteQkRoles] = useState<string[]>([]);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Edit user state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState("member");
  const [editQkRoles, setEditQkRoles] = useState<string[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const handleRoleChange = useCallback(
    async (membershipId: string, newRole: string, prevRole: string) => {
      setUpdating(membershipId);
      setRows((prev) =>
        prev.map((r) => (r.membershipId === membershipId ? { ...r, role: newRole } : r))
      );
      try {
        const res = await fetch(`/api/qk/members/${membershipId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        });
        if (!res.ok) {
          const { error } = (await res.json()) as { error?: string };
          setRows((prev) =>
            prev.map((r) => (r.membershipId === membershipId ? { ...r, role: prevRole } : r))
          );
          alert(error ?? "Failed to update role");
        }
      } catch {
        setRows((prev) =>
          prev.map((r) => (r.membershipId === membershipId ? { ...r, role: prevRole } : r))
        );
        alert("Failed to update role");
      } finally {
        setUpdating(null);
      }
    },
    []
  );

  const handleInvite = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setInviteError(null);
      if (!inviteEmail.trim() || !inviteName.trim()) {
        setInviteError("Email and name are required");
        return;
      }
      if (invitePassword && invitePassword.length < 8) {
        setInviteError("Password must be at least 8 characters");
        return;
      }
      setInviting(true);
      try {
        const res = await fetch("/api/qk/members/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: inviteEmail.trim(),
            name: inviteName.trim(),
            ...(invitePassword.trim() ? { password: invitePassword.trim() } : {}),
            role: inviteRole,
            qkRoles: inviteQkRoles,
          }),
        });
        const json = (await res.json()) as {
          error?: string;
          data?: { temporaryPassword?: string | null };
        };
        if (!res.ok) {
          setInviteError(json.error ?? "Failed to add user");
          return;
        }
        if (json.data?.temporaryPassword) {
          setCreatedCreds({ email: inviteEmail.trim(), password: json.data.temporaryPassword });
          setCopied(false);
        }
        setShowInvite(false);
        setInviteEmail("");
        setInviteName("");
        setInvitePassword("");
        setInviteRole("member");
        setInviteQkRoles([]);
        router.refresh();
      } catch {
        setInviteError("Failed to add user");
      } finally {
        setInviting(false);
      }
    },
    [inviteEmail, inviteName, invitePassword, inviteRole, inviteQkRoles, router]
  );

  function startEdit(row: Row) {
    setEditingId(row.membershipId);
    setEditName(row.name ?? "");
    setEditEmail(row.email);
    setEditRole(row.role);
    setEditQkRoles(row.qkRoles ?? []);
    setEditError(null);
  }

  async function saveEdit(row: Row) {
    setEditError(null);
    if (!editName.trim() || !editEmail.trim()) {
      setEditError("Name and email are required");
      return;
    }
    setSavingEdit(true);
    try {
      const payload: Record<string, unknown> = {
        name: editName.trim(),
        email: editEmail.trim(),
        qkRoles: editQkRoles,
      };
      if (canEditRole(row) && editRole !== row.role) {
        payload.role = editRole;
      }
      const res = await fetch(`/api/qk/members/${row.membershipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setEditError(json.error ?? "Failed to update member");
        return;
      }
      setEditingId(null);
      router.refresh();
    } catch {
      setEditError("Failed to update member");
    } finally {
      setSavingEdit(false);
    }
  }

  const canEditRole = (row: Row) => {
    if (!isAdmin) return false;
    if (row.userId === currentUserId) return false;
    if (row.role === "owner" && currentUserRole !== "owner") return false;
    return true;
  };

  async function handleDelete(row: Row) {
    if (!confirm(`Remove ${row.name || row.email} from this organisation?`)) return;
    setUpdating(row.membershipId);
    try {
      const res = await fetch(`/api/qk/members/${row.membershipId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        alert(json.error ?? "Failed to remove user");
        return;
      }
      setRows((prev) => prev.filter((r) => r.membershipId !== row.membershipId));
      router.refresh();
    } catch {
      alert("Failed to remove user");
    } finally {
      setUpdating(null);
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-medium text-foreground">Members</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {rows.length} {rows.length === 1 ? "person" : "people"} in your organisation
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowInvite((v) => !v)}
            className="qk-btn-primary inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium"
          >
            {showInvite ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showInvite ? "Cancel" : "Add user"}
          </button>
        )}
      </div>

      {createdCreds && (
        <div className="mb-5 rounded-xl border border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs space-y-1">
            <p className="font-bold text-emerald-900 dark:text-emerald-200">
              User added · Share this temporary password (user will be required to change it on first login)
            </p>
            <p className="text-emerald-800 dark:text-emerald-300">
              Email: <span className="font-mono font-semibold">{createdCreds.email}</span> · Password:{" "}
              <span className="font-mono font-semibold">{createdCreds.password}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(createdCreds.password);
                setCopied(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-400 bg-white dark:bg-card text-xs font-semibold text-emerald-800 dark:text-emerald-200"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy password"}
            </button>
            <button
              type="button"
              onClick={() => setCreatedCreds(null)}
              className="p-1 text-emerald-700 hover:opacity-70"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {showInvite && (
        <form
          onSubmit={handleInvite}
          className="qk-data-card p-5 mb-5 flex flex-col gap-4"
        >
          <p className="text-sm font-semibold text-foreground">Add a new user</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Full name *"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              required
              className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <input
              type="email"
              placeholder="Email address *"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
              className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Temporary password (auto-generated if blank)"
                value={invitePassword}
                onChange={(e) => setInvitePassword(e.target.value)}
                className="flex-1 border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                onClick={() => {
                  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
                  let out = "";
                  for (let i = 0; i < 12; i++) {
                    out += chars[Math.floor(Math.random() * chars.length)];
                  }
                  setInvitePassword(out);
                }}
                title="Generate temporary password"
                className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold hover:bg-accent shrink-0"
              >
                <KeyRound className="h-3.5 w-3.5" /> Generate
              </button>
            </div>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "admin" | "member")}
              className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="member">Platform role: Member</option>
              <option value="admin">Platform role: Admin</option>
            </select>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2">
              Quickito operational roles
            </p>
            <QkRolePicker selected={inviteQkRoles} onChange={setInviteQkRoles} />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={inviting}
              className="qk-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {inviting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Add user
            </button>
          </div>
          {inviteError && <p className="text-xs text-destructive">{inviteError}</p>}
        </form>
      )}

      <div className="qk-data-card overflow-hidden">
        {rows.length === 0 ? (
          <p className="text-center text-muted-foreground py-12 text-sm">No members found.</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const initials = row.name
                ? row.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
                : row.email.slice(0, 2).toUpperCase();
              const isCurrentUser = row.userId === currentUserId;
              const roleColor = ROLE_COLOR[row.role] ?? ROLE_COLOR.member;
              const isUpdating = updating === row.membershipId;
              const editable = canEditRole(row);
              const isEditing = editingId === row.membershipId;

              return (
                <li key={row.membershipId} className="px-5 py-4 space-y-3">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary shrink-0">
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground truncate">{row.name}</p>
                        {isCurrentUser && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{row.email}</p>
                      {row.qkRoles.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {row.qkRoles.map((r) => (
                            <span
                              key={r}
                              className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                            >
                              {QK_ROLE_OPTIONS.find((o) => o.id === r)?.label ?? r}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {editable ? (
                        <div className="relative inline-flex items-center">
                          {isUpdating && (
                            <Loader2 className="absolute left-2 h-3 w-3 animate-spin text-muted-foreground" />
                          )}
                          <select
                            value={row.role}
                            disabled={isUpdating}
                            onChange={(e) => handleRoleChange(row.membershipId, e.target.value, row.role)}
                            className={`text-xs font-medium pl-6 pr-2 py-1 rounded-full border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 ${isUpdating ? "opacity-50" : ""}`}
                          >
                            {currentUserRole === "owner" && <option value="owner">Owner</option>}
                            <option value="admin">Admin</option>
                            <option value="member">Member</option>
                          </select>
                        </div>
                      ) : (
                        <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${roleColor}`}>
                          {row.role === "owner" || row.role === "admin" ? (
                            <Shield className="h-3 w-3" />
                          ) : (
                            <User className="h-3 w-3" />
                          )}
                          {ROLE_LABEL[row.role] ?? row.role}
                        </span>
                      )}
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => (isEditing ? setEditingId(null) : startEdit(row))}
                            title="Edit user details & roles"
                            className="h-8 w-8 rounded-lg border border-border bg-background grid place-items-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                          >
                            {isEditing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                          </button>
                          {canEditRole(row) && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleDelete(row)}
                              title="Delete user"
                              className="h-8 w-8 rounded-lg border border-border bg-background grid place-items-center text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="ml-14 p-4 rounded-xl border border-border bg-muted/30 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Full name"
                          className="border border-border bg-background text-foreground rounded-lg px-3 py-1.5 text-sm"
                        />
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="Email"
                          className="border border-border bg-background text-foreground rounded-lg px-3 py-1.5 text-sm"
                        />
                        {editable && (
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value)}
                            className="border border-border bg-background text-foreground rounded-lg px-3 py-1.5 text-sm"
                          >
                            {currentUserRole === "owner" && <option value="owner">Owner</option>}
                            <option value="admin">Admin</option>
                            <option value="member">Member</option>
                          </select>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-1.5">
                          Quickito operational roles
                        </p>
                        <QkRolePicker selected={editQkRoles} onChange={setEditQkRoles} />
                      </div>
                      {editError && <p className="text-xs text-destructive">{editError}</p>}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => saveEdit(row)}
                          className="qk-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                        >
                          {savingEdit && <Loader2 className="h-3 w-3 animate-spin" />}
                          Save changes
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-medium hover:bg-accent"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
