"use client";

import { useState } from "react";

import { Button } from "./Button";
import { Input } from "./Input";

export type ColorPickerProps = {
  id: string;
  name: string;
  initial?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
};

export function ColorPicker({ id, name, initial = "", disabled, invalid, describedBy }: ColorPickerProps) {
  const [value, setValue] = useState(initial);
  const valid = /^#[0-9a-fA-F]{6}$/.test(value);

  return (
    <div className="ec-color-picker">
      <Input
        type="color"
        className="ec-color-picker__swatch"
        aria-label="Selecionar cor"
        value={valid ? value : "#6143B9"}
        onChange={(event) => setValue(event.target.value.toUpperCase())}
        disabled={disabled}
      />
      <Input
        id={id}
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Tema padrão"
        maxLength={7}
        disabled={disabled}
        invalid={invalid}
        aria-describedby={describedBy}
      />
      <Button type="button" variant="secondary" disabled={disabled || !value} onClick={() => setValue("")}>
        Restaurar padrão
      </Button>
    </div>
  );
}
