import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getGspCredentials } from "@nimasu/qk-compliance";

export default async function ComplianceSettingsPage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();

  if (!can(qkUser, "qk:compliance:manage-credentials")) {
    return (
      <div className="text-sm text-muted-foreground">
        You don&apos;t have permission to manage GSP / IRP credentials.
      </div>
    );
  }

  const creds = await getGspCredentials(tenant.id);

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <div className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-1">Settings</div>
        <h1 className="text-2xl font-semibold text-gray-900">E-invoice / GSP Credentials</h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure your GSP (GST Suvidha Provider) or direct IRP credentials for generating IRNs and e-way bills.
          Passwords are encrypted with AES-256 and never stored in plaintext.
        </p>
      </div>

      {/* Mode indicator */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6 text-sm text-amber-800">
        <strong>Current mode:</strong>{" "}
        {process.env.QK_COMPLIANCE_MODE === "live"
          ? "Live — calls real NIC IRP. Ensure credentials are valid before generating IRNs."
          : process.env.QK_COMPLIANCE_MODE === "sandbox"
          ? "Sandbox — calls NIC sandbox IRP. Safe for testing."
          : "Mock — no real IRP calls. Set QK_COMPLIANCE_MODE=sandbox or live to connect."}
      </div>

      {creds ? (
        <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700">Current Configuration</h2>
            <div className="flex gap-2">
              <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${creds.mode === "live" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                {creds.mode}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                {creds.provider}
              </span>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">GSTIN</dt>
              <dd className="mt-0.5 font-mono text-xs text-gray-800">{creds.gstin}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">IRP Username</dt>
              <dd className="mt-0.5 text-gray-800">{creds.irpUsername}</dd>
            </div>
            {creds.clientId && (
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wide">Client ID</dt>
                <dd className="mt-0.5 font-mono text-xs text-gray-800">{creds.clientId}</dd>
              </div>
            )}
            {creds.lastTestedAt && (
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wide">Last Tested</dt>
                <dd className="mt-0.5 text-xs text-gray-600">
                  {new Date(creds.lastTestedAt).toLocaleString("en-IN")}
                  {creds.lastTestPassed != null && (
                    <span className={`ml-2 ${creds.lastTestPassed ? "text-green-600" : "text-red-500"}`}>
                      {creds.lastTestPassed ? "✓ passed" : "✗ failed"}
                    </span>
                  )}
                </dd>
              </div>
            )}
          </dl>

          {/* Test connection — POST to test API, using a client action in a server context is a form action */}
          <form action="/api/qk/compliance/credentials/test" method="POST" className="mt-4">
            <button
              type="submit"
              className="border border-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-gray-50 transition-colors"
            >
              Test Connection
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-gray-50 border border-dashed border-gray-200 rounded-xl p-6 mb-6 text-center text-sm text-gray-500">
          No credentials configured yet.
        </div>
      )}

      {/* Add / update form */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">
          {creds ? "Update Credentials" : "Add Credentials"}
        </h2>
        <form action="/api/qk/compliance/credentials" method="POST" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="gstin">GSTIN *</label>
              <input
                id="gstin"
                name="gstin"
                type="text"
                required
                maxLength={15}
                defaultValue={creds?.gstin ?? ""}
                placeholder="22AAAAA0000A1Z5"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="provider">Provider</label>
              <select
                id="provider"
                name="provider"
                defaultValue={creds?.provider ?? "nic"}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="nic">NIC (Direct IRP)</option>
                <option value="mastech">Mastech GSP</option>
                <option value="karvy">Karvy GSP</option>
                <option value="other">Other GSP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="irpUsername">IRP Username *</label>
              <input
                id="irpUsername"
                name="irpUsername"
                type="text"
                required
                defaultValue={creds?.irpUsername ?? ""}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="password">
                IRP Password *{creds && <span className="text-gray-400 font-normal"> (leave blank to keep existing)</span>}
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required={!creds}
                placeholder={creds ? "••••••••" : ""}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="clientId">Client ID (GSP)</label>
              <input
                id="clientId"
                name="clientId"
                type="text"
                defaultValue={creds?.clientId ?? ""}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="clientSecret">Client Secret (GSP)</label>
              <input
                id="clientSecret"
                name="clientSecret"
                type="password"
                placeholder={creds ? "••••••••" : ""}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="mode">Environment</label>
              <select
                id="mode"
                name="mode"
                defaultValue={creds?.mode ?? "sandbox"}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="sandbox">Sandbox (testing)</option>
                <option value="live">Live (production)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="submit"
              className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              {creds ? "Update Credentials" : "Save Credentials"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

