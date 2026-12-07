"use client";

import { useEffect, useRef, useState } from "react";

import { Input } from "@/design-system";

import { findCity, searchCities } from "./city-search";
import type { BrazilCity } from "./locations";

/**
 * City search, following the WAI-ARIA combobox pattern with a list popup.
 * Typing filters the cities (ignoring case and accents) and highlights the
 * first match; the arrow keys move, Enter, Tab or a click choose, Escape
 * closes. A name typed in full is matched when leaving the field. The text
 * is what the form sends as `city`; the server accepts only a city of the
 * chosen state.
 */
export function CityField({
  id,
  cities,
  value,
  onChange,
  onPick,
  placeholder,
  required,
  disabled,
  readOnly,
  invalid,
  describedBy,
}: {
  id: string;
  cities: BrazilCity[];
  value: string;
  /** The text as typed. */
  onChange: (text: string) => void;
  /** A city chosen from the list or matched by name. */
  onPick: (city: BrazilCity) => void;
  placeholder: string;
  required: boolean;
  disabled: boolean;
  readOnly: boolean;
  invalid?: boolean;
  /** The id of the field's error message, while it shows one. */
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);

  const matches = searchCities(cities, value);
  const expanded = open && !readOnly && matches.length > 0;
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    if (expanded && active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [expanded, active]);

  function pick(city: BrazilCity) {
    onPick(city);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="city-field">
      <Input
        id={id}
        name="city"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        maxLength={100}
        value={value}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!expanded) {
              setOpen(true);
              setActive(0);
              return;
            }
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((index) => (index + step + matches.length) % matches.length);
          } else if (event.key === "Enter" && expanded && matches[active]) {
            // Chooses the city instead of submitting the form.
            event.preventDefault();
            pick(matches[active]);
          } else if (event.key === "Escape" && expanded) {
            event.preventDefault();
            setOpen(false);
          } else if (event.key === "Tab" && expanded && matches[active] && value.trim()) {
            pick(matches[active]);
          }
        }}
        onBlur={() => {
          setOpen(false);
          const city = findCity(cities, value);
          if (city && city[0] !== value) pick(city);
        }}
      />
      <ul id={listId} ref={listRef} role="listbox" aria-label="Cidades" className="city-field__list" hidden={!expanded}>
        {expanded && matches.map((city, index) => (
          <li
            key={city[0]}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            // Keeps the focus in the field, so choosing does not blur it first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(city)}
          >
            {city[0]}
          </li>
        ))}
      </ul>
      {/* Over the page like the list, so nothing moves when it closes. */}
      {open && !readOnly && cities.length > 0 && matches.length === 0 && (
        <p role="status" className="city-field__list city-field__empty">Nenhuma cidade encontrada com esse nome.</p>
      )}
    </div>
  );
}
