import { createTenantDb, platformSchema } from "@nimasu/db-core";
import * as qkSchema from "./schema";

// Compose the tenant-typed client from platform base tables + quickito tables.
const composed = { ...platformSchema, ...qkSchema };
const tenantDb = createTenantDb(composed);

export const db = tenantDb.db;
export const withTenant = tenantDb.withTenant;
export const batchWithTenant = tenantDb.batchWithTenant;
export type Database = typeof db;

// One import surface: platform tables + quickito tables (matches old @nimasu/db/schema).
export * from "@nimasu/db-core/schema";
export * from "./schema";

