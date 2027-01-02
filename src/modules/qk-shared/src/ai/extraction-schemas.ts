// Extraction schema registry — defines, per document type, the fields the AI
// should pull out of an uploaded document. Pure data + types (no runtime deps),
// safe to import from both server routes and client UI.

export type DocType =
  | "sales_inquiry"
  | "quotation"
  | "purchase_order"
  | "work_order"
  | "product_list"
  | "bom";

export type FieldType = "string" | "number" | "date" | "array" | "lineItems";

export interface FieldSpec {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  /** For lineItems: the shape of each row. */
  itemShape?: { key: string; label: string; type: FieldType; hint?: string }[];
}

export interface ExtractionSchema {
  label: string;
  /** Whether a create route exists to save the reviewed result. */
  saveable: boolean;
  fields: FieldSpec[];
}

const LINE_ITEM_SHAPE: FieldSpec["itemShape"] = [
  { key: "description", label: "Description", type: "string" },
  { key: "qty", label: "Quantity", type: "number" },
  { key: "uom", label: "Unit", type: "string", hint: "e.g. NOS, KG, MTR" },
];

const PRICED_LINE_ITEM_SHAPE: FieldSpec["itemShape"] = [
  { key: "description", label: "Description", type: "string" },
  { key: "hsn", label: "HSN", type: "string" },
  { key: "qty", label: "Quantity", type: "number" },
  { key: "uom", label: "Unit", type: "string" },
  { key: "rate", label: "Rate", type: "number" },
  { key: "taxRate", label: "Tax %", type: "number" },
];

export const EXTRACTION_SCHEMAS: Record<DocType, ExtractionSchema> = {
  sales_inquiry: {
    label: "Sales inquiry",
    saveable: true,
    fields: [
      { key: "partyName", label: "Customer", type: "string", required: true, hint: "Buying company name" },
      { key: "contactName", label: "Primary contact", type: "string" },
      { key: "subject", label: "Inquiry subject", type: "string", required: true },
      { key: "expectedDate", label: "Response due", type: "date", hint: "ISO date if stated" },
      { key: "details", label: "Customer requirement", type: "string", hint: "Full requirement text" },
      { key: "items", label: "Requested items", type: "lineItems", itemShape: LINE_ITEM_SHAPE },
    ],
  },
  quotation: {
    label: "Quotation",
    saveable: true,
    fields: [
      { key: "partyName", label: "Customer", type: "string", required: true },
      { key: "validTill", label: "Valid till", type: "date" },
      { key: "terms", label: "Terms", type: "string" },
      { key: "items", label: "Line items", type: "lineItems", itemShape: PRICED_LINE_ITEM_SHAPE },
    ],
  },
  purchase_order: {
    label: "Purchase order",
    saveable: true,
    fields: [
      { key: "supplierName", label: "Supplier", type: "string", required: true },
      { key: "expectedBy", label: "Expected by", type: "date" },
      { key: "terms", label: "Terms", type: "string" },
      { key: "items", label: "Line items", type: "lineItems", itemShape: PRICED_LINE_ITEM_SHAPE },
    ],
  },
  bom: {
    label: "Bill of materials",
    saveable: true,
    fields: [
      { key: "finishedGood", label: "Finished good", type: "string", required: true },
      { key: "items", label: "Components", type: "lineItems", itemShape: [
        { key: "description", label: "Component", type: "string" },
        { key: "qty", label: "Qty", type: "number" },
        { key: "uom", label: "Unit", type: "string" },
        { key: "scrapPct", label: "Scrap %", type: "number" },
      ] },
    ],
  },
  product_list: {
    label: "Stock item list",
    saveable: true,
    fields: [
      { key: "items", label: "Stock items", type: "lineItems", itemShape: [
        { key: "code", label: "SKU / Code", type: "string" },
        { key: "name", label: "Name", type: "string" },
        { key: "type", label: "Type (finished_good, raw_material, wip, consumable)", type: "string" },
        { key: "uom", label: "Unit (PCS, NOS, KG, MTR, SET, LOT, BOX)", type: "string" },
        { key: "hsn", label: "HSN", type: "string" },
        { key: "gstRate", label: "GST %", type: "number" },
        { key: "standardCost", label: "Standard cost", type: "number" },
        { key: "sellingPrice", label: "Selling price", type: "number" },
        { key: "reorderLevel", label: "Reorder level", type: "number" },
        { key: "openingQty", label: "Opening stock qty", type: "number" },
      ] },
    ],
  },
  work_order: {
    label: "Work order",
    saveable: false,
    fields: [
      { key: "reference", label: "Reference", type: "string" },
      { key: "finishedGood", label: "Product", type: "string" },
      { key: "qty", label: "Quantity", type: "number" },
      { key: "dueDate", label: "Due date", type: "date" },
      { key: "items", label: "Operations / materials", type: "lineItems", itemShape: LINE_ITEM_SHAPE },
    ],
  },
};

