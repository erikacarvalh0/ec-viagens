# Form feedback

## Results of saving

What happens after a form is saved (or fails to) shows as a **toast**: a
floating Notice at the bottom center of the screen that goes away after 2 s
(paused while the pointer is on it). Errors are announced at once
(`role="alert"`), successes politely (`role="status"`).

- Forms report through `FormFeedback` (`src/components/FormFeedback.tsx`),
  which calls `useToast()` from the `Toaster` in the root layout. Pass the
  action state as `trigger` so the same message shows again after another
  try. `inline` keeps a message next to its control instead, e.g. "Link
  copiado!" in `CopyField`, which saves nothing.
- With a modal dialog open, the toast goes inside it: a modal sits in the
  browser's top layer and makes the rest of the page inert, so a toast
  elsewhere would be hidden and not read out.
- A save that ends on another page asks for the toast in the address
  (`?salvo=1` after editing a trip); `SavedToast` shows it and drops the
  parameter so a reload doesn't repeat it.
- Field errors stay under their fields (`FieldError`, validated on blur).
- End-to-end tests lengthen toasts with `NEXT_PUBLIC_TOAST_MS`.

## Saving only what changed

Edit forms keep their submit button disabled until a field differs from
what was saved (`useDirtyForm`): editing a trip, the profile, the transport
once saved, the payment-reminder consent, a photo caption and the reminder
day. Going back to the saved values disables it again; a save makes the
current values the new starting point. A profile whose state or city were
typed by hand before the lists existed can be saved as shown, which stores
them in the lists' form.
