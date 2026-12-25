"use client";

import { useState, useCallback } from "react";
import { Shield, User, Loader2, Plus, X } from "lucide-react";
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

type Row = {
  membershipId: string;
  role: string;
  joinedAt: string | Date | null;
  userId: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
};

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
  const [updating, setUpdating] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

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
          const { error } = await res.json() as { error?: string };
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
      setInviting(true);
      try {
        const res = await fetch("/api/qk/members/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: inviteEmail.trim(), name: inviteName.trim(), role: inviteRole }),
        });
        const json = await res.json() as { error?: string };
        if (!res.ok) {
          setInviteError(json.error ?? "Failed to invite member");
          return;
        }
        setShowInvite(false);
        setInviteEmail("");
        setInviteName("");
        setInviteRole("member");
        router.refresh();
      } catch {
        setInviteError("Failed to invite member");
      } finally {
        setInviting(false);
      }
    },
    [inviteEmail, inviteName, inviteRole, router]
  );

  const canEditRole = (row: Row) => {
    if (!isAdmin) return false;
    if (row.userId === currentUserId) return false;
    // Only owners can change another owner's role
    if (row.role === "owner" && currentUserRole !== "owner") return false;
    return true;
  };

  return (
    <div className="max-w-3xl">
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
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-3 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {showInvite ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            Invite member
          </button>
        )}
      </div>

      {showInvite && (
        <form
          onSubmit={handleInvite}
          className="bg-card rounded-xl border border-border p-5 mb-4 flex flex-col gap-3"
        >
          <p className="text-sm font-medium text-foreground">Invite a new member</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="email"
              placeholder="Email address"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
              className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <input
              type="text"
              placeholder="Full name"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              required
              className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex items-center gap-3">
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "admin" | "member")}
              className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {inviting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Send invite
            </button>
          </div>
          {inviteError && <p className="text-xs text-destructive">{inviteError}</p>}
        </form>
      )}

      <div className="bg-card rounded-xl border border-border overflow-hidden">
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

              return (
                <li key={row.membershipId} className="flex items-center gap-4 px-5 py-4">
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
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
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
                    {row.joinedAt && (
                      <span className="text-xs text-muted-foreground hidden sm:block">
                        Joined{" "}
                        {new Date(row.joinedAt).toLocaleDateString("en-IN", {
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

