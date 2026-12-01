import { expect, type Locator } from "@playwright/test";

/**
 * The WhatsApp field moves the caret past the prefix just after it gets
 * focus; waits for that, since Playwright types faster than a person.
 */
export async function caretAtEnd(field: Locator) {
  const length = (await field.inputValue()).length;
  await expect.poll(() => field.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd]))
    .toEqual([length, length]);
}
