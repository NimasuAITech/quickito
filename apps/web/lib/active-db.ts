// Data-access for this repo's apps/web resolves to the vertical's composed, typed db
// client (platform tables + qk tables). apps/web code imports db/withTenant/schema
// from here.
export * from "@nimasu/qk-db";

