/**
 * A field's validation message. Point the field's `aria-describedby` at `id`
 * and set its `invalid` while there is a message.
 */
export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <small id={id} className="field-error">{message}</small> : null;
}

/** Props that tie a field to its `FieldError`. */
export function errorProps(id: string, message?: string) {
  return { invalid: Boolean(message), "aria-describedby": message ? id : undefined };
}
