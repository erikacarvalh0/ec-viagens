"use client";

import { useRef, useState } from "react";

import { Button } from "@/design-system";

import { FormFeedback } from "./FormFeedback";

/**
 * A value people paste elsewhere (a link, an e-mail), shown whole, with a
 * button that copies it. The text wraps, so long values stay readable on
 * phones.
 */
export function CopyField({
  label,
  value,
  buttonLabel = "Copiar",
  copiedMessage,
}: {
  label: string;
  value: string;
  buttonLabel?: string;
  /** Shown after a successful copy, saying what to do next. */
  copiedMessage: string;
}) {
  const valueRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");

  async function copy() {
    setCopied("");
    setError("");
    try {
      await navigator.clipboard.writeText(value);
      setCopied(copiedMessage);
    } catch {
      // Clipboard access can be blocked (permissions, insecure context): select it for a manual copy.
      const selection = window.getSelection();
      if (valueRef.current && selection) {
        const range = document.createRange();
        range.selectNodeContents(valueRef.current);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setError("Não foi possível copiar automaticamente. O texto está selecionado: copie com Ctrl+C ou ⌘+C.");
    }
  }

  return (
    <div className="copy-field">
      <span className="copy-field__label">{label}</span>
      <div className="copy-field__row">
        <code ref={valueRef} className="copy-field__value">{value}</code>
        <Button type="button" size="sm" onClick={copy}>{buttonLabel}</Button>
      </div>
      <FormFeedback error={error} success={copied} inline compact />
    </div>
  );
}
