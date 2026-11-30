/**
 * Result of a server action shown in a form (often through useActionState).
 * An empty `error` means the action succeeded.
 */
export type ActionState = { error: string; success?: boolean };
