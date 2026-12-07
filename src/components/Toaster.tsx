"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Toast } from "@/design-system";

/** How long a toast stays, in ms. End-to-end tests lengthen it (NEXT_PUBLIC_TOAST_MS). */
export const TOAST_MS = Number(process.env.NEXT_PUBLIC_TOAST_MS) || 2000;

type ToastTone = "success" | "error";
type Shown = { id: number; tone: ToastTone; message: string; target: Element };
type ShowToast = (message: string, tone?: ToastTone) => void;

const ToastContext = createContext<ShowToast>(() => {});

/** Shows a toast with the result of saving: `toast("Salvo.")`, `toast("Erro.", "error")`. */
export function useToast(): ShowToast {
  return useContext(ToastContext);
}

/**
 * Where a toast must go to be seen: inside the open modal dialog, if any. A
 * modal sits in the browser's top layer and makes the rest of the page
 * inert, so a toast elsewhere would be hidden and not read out.
 */
function toastTarget(): Element {
  const dialogs = document.querySelectorAll("dialog[open]");
  return dialogs[dialogs.length - 1] ?? document.body;
}

/** Holds the one toast on screen, for TOAST_MS (paused while the pointer is on it). */
export function Toaster({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [paused, setPaused] = useState(false);
  const next = useRef(0);

  const show = useCallback<ShowToast>((message, tone = "success") => {
    if (!message) return;
    next.current += 1;
    setPaused(false);
    setShown({ id: next.current, tone, message, target: toastTarget() });
  }, []);

  useEffect(() => {
    if (!shown || paused) return;
    const timer = window.setTimeout(() => setShown((current) => (current?.id === shown.id ? null : current)), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [shown, paused]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {shown && shown.target.isConnected && createPortal(
        <Toast key={shown.id} tone={shown.tone} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          {shown.message}
        </Toast>,
        shown.target,
      )}
    </ToastContext.Provider>
  );
}
