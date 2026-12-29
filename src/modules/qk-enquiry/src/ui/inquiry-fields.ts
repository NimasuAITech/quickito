export const INQUIRY_FIELDS: [number, string, string, string?][] = [
  [0, "received", "Inquiry received", "date"], [0, "responseDue", "Response due", "date"], [0, "source", "Inquiry source"], [0, "owner", "Owner"],
  [1, "product", "Product / part"], [1, "partNo", "Customer part number"], [1, "quantity", "Estimated quantity (with unit)"], [1, "frequency", "Demand frequency"],
  [1, "material", "Material specification"], [1, "targetPrice", "Target price (₹)", "number"], [1, "criticalSpecs", "Critical specifications"],
];

export const ITEM_FIELDS: [string, string][] = [["partNo", "Customer part no."], ["frequency", "Demand frequency"], ["material", "Material spec"], ["targetPrice", "Target price (₹)"], ["criticalSpecs", "Critical specs"]];
