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
      <Button onClick={() => setOpen(true)} data-track="enquiry:new">
        <Plus className="h-4 w-4 mr-1.5" /> New inquiry
      </Button>
      <EnquiryCreateSheet parties={parties} open={open} onOpenChange={setOpen} />
    </>
  );
}

