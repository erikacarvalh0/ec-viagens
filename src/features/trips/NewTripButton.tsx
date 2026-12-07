"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/design-system";

import { createTrip } from "./actions";
import { TripForm } from "./TripForm";

/** "Nova viagem": opens the new-trip dialog and refreshes the page after creating. */
export function NewTripButton() {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" size={17} />
        Nova viagem
      </Button>
      <TripForm
        open={open}
        onClose={() => setOpen(false)}
        onCreate={async (draft) => {
          const created = await createTrip(draft);
          if ("error" in created) return created.error;
          setOpen(false);
          startRefresh(() => router.refresh());
        }}
      />
    </>
  );
}
