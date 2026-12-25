// AI engine barrel. All modules here are client-safe to IMPORT (no top-level
// server/DB imports): the provider's gateway import is dynamic and only runs
// server-side. Routes use callModel; client UI uses the schemas/parse types.
export * from "./provider";
export * from "./extraction-schemas";
export * from "./build-extraction-prompt";
export * from "./parse-json";

