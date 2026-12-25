import { db } from "@/lib/active-db";
import { tenants } from "@/lib/active-db";
import { desc } from "drizzle-orm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Super Admin — Tenants" };

export default async function SuperAdminTenantsPage() {
  const allTenants = await db.query.tenants.findMany({
    orderBy: [desc(tenants.createdAt)],
    limit: 100,
  });

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">All Tenants</h1>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Name</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Slug</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Created</th>
            </tr>
          </thead>
          <tbody>
            {allTenants.map((tenant) => (
              <tr key={tenant.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{tenant.name}</td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{tenant.slug}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    tenant.status === "active" ? "bg-green-50 text-green-700" :
                    tenant.status === "trial" ? "bg-yellow-50 text-yellow-700" :
                    "bg-red-50 text-red-700"
                  }`}>
                    {tenant.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-400 text-xs">
                  {new Date(tenant.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

