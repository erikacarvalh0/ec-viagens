type FormFeedbackProps = {
  /** Announced immediately to assistive technology (`role="alert"`). */
  error?: string;
  /** Announced politely (`role="status"`). Falsy values render nothing. */
  success?: string | false;
  /** Use `<small>` instead of `<p>` for compact inline forms. */
  compact?: boolean;
};

/** Error and success messages shown after a form or action runs. */
export function FormFeedback({ error, success, compact = false }: FormFeedbackProps) {
  const Message = compact ? "small" : "p";

  return (
    <>
      {error && <Message role="alert">{error}</Message>}
      {success && <Message role="status">{success}</Message>}
    </>
  );
}
