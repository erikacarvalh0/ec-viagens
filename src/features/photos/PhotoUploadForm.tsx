"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Input } from "@/design-system";

import { validateSelectedPhoto } from "./upload-client";

export function PhotoUploadForm({ tripId }: { tripId: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ error?: string; success?: string } | null>(null);
  const [selectionError, setSelectionError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  return (
    <form ref={formRef} className="ec-panel photo-form" aria-labelledby="photo-upload-title" onSubmit={(event) => {
      event.preventDefault();
      const error = validateSelectedPhoto(selectedFile);
      if (error) {
        setSelectionError(error);
        return;
      }
      const form = new FormData(event.currentTarget);
      startTransition(async () => {
        try {
          const response = await fetch(`/api/trips/${tripId}/photos`, {
            method: "POST",
            body: form,
          });
          if (!response.ok) throw new Error("Falha no upload.");
          setResult({ success: "Foto adicionada." });
          setSelectedFile(null);
          setSelectionError("");
          formRef.current?.reset();
          router.refresh();
        } catch {
          setResult({ error: "Não foi possível enviar a foto. Tente novamente." });
        }
      });
    }}>
      <h2 id="photo-upload-title">Adicionar foto</h2>
      <div className="form-field">
        <label htmlFor="photo-file">Foto (JPEG ou PNG, até 5 MB)</label>
        <input
          id="photo-file"
          className="photo-form__file"
          type="file"
          name="photo"
          accept="image/jpeg,image/png"
          required
          disabled={pending}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0] ?? null;
            const error = validateSelectedPhoto(file);
            setSelectionError(error ?? "");
            setSelectedFile(error ? null : file);
            setResult(null);
          }}
        />
      </div>
      {previewUrl && (
        // The blob URL is local to the user's browser and never publicly exposed.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt="Pré-visualização da foto selecionada"
          width={240}
          className="photo-image"
        />
      )}
      <FormFeedback error={selectionError} />
      <div className="form-field">
        <label htmlFor="photo-caption">Legenda (opcional)</label>
        <Input id="photo-caption" type="text" name="caption" maxLength={200} disabled={pending} />
      </div>
      <Button type="submit" disabled={pending || !selectedFile || Boolean(selectionError)}>
        {pending ? "Enviando..." : "Adicionar foto"}
      </Button>
      <FormFeedback trigger={result} error={result?.error} success={result?.success} />
    </form>
  );
}
