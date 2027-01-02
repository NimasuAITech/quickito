"use client";

import { useState } from "react";
import { Button } from "@nimasu/ui";
import { Plus } from "lucide-react";
import { EnquiryCreateSheet, type PartyOption } from "./EnquiryCreateSheet";

export type { PartyOption };

/**
 * Thin trigger + stepped create slide-over. Kept as `EnquiryForm` so existing
 * call sites (`canCreate && <EnquiryForm parties=… />`) are unchanged.
 */
export function EnquiryForm({ parties }: { parties: PartyOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" onClick={() => setOpen(true)} data-track="enquiry:new">
        <Plus className="h-3.5 w-3.5 mr-1.5" /> Inquiry
      </Button>
      <EnquiryCreateSheet parties={parties} open={open} onOpenChange={setOpen} />
    </>
  );
}

