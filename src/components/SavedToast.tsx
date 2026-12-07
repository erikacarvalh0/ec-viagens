"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useToast } from "./Toaster";

/**
 * Shows a toast for a save that ended on another page (e.g. "?salvo=1" after
 * editing a trip), then drops the parameter so a reload doesn't repeat it.
 */
export function SavedToast({ message }: { message: string }) {
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    toast(message);
    router.replace(pathname, { scroll: false });
  }, [message, pathname, router, toast]);

  return null;
}
