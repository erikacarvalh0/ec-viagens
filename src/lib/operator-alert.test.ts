import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ send: vi.fn(), after: vi.fn() }));
vi.mock("@/features/notifications/email", () => ({ sendEmail: mocks.send }));
vi.mock("next/server", () => ({ after: mocks.after }));

import { alertOperator, sendOperatorAlert } from "./operator-alert";

describe("operator alerts", () => {
  beforeEach(() => {
    vi.stubEnv("OPERATOR_ALERT_EMAIL", "operator@example.test");
    mocks.send.mockReset().mockResolvedValue("email-1");
    mocks.after.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sends nothing without a destination", async () => {
    vi.stubEnv("OPERATOR_ALERT_EMAIL", "");
    await sendOperatorAlert({ event: "payment_reconciliation_failed" });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("repeats the same message and key within an hour, and a new key in the next", async () => {
    const alert = { event: "payment_webhook_unreconciled", detail: "unmatched" } as const;
    await sendOperatorAlert(alert, new Date("2026-12-27T10:01:00Z"));
    await sendOperatorAlert(alert, new Date("2026-12-27T10:59:00Z"));
    await sendOperatorAlert(alert, new Date("2026-12-27T11:00:00Z"));

    const [first, second, third] = mocks.send.mock.calls;
    expect(first[0]).toMatchObject({ to: "operator@example.test" });
    expect(first[1]).toBe("operator-alert/payment_webhook_unreconciled/unmatched/2026-12-27T10");
    expect(second).toEqual(first);
    expect(third[1]).not.toBe(first[1]);
  });

  it("only logs when the e-mail fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.send.mockRejectedValue(new Error("private details"));
    await expect(sendOperatorAlert({ event: "reminder_processing_failed" })).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(JSON.stringify({ event: "operator_alert_not_sent", alert: "reminder_processing_failed" }));
    warn.mockRestore();
  });

  it("waits for the response before sending", async () => {
    alertOperator({ event: "reminder_processing_failed" });
    expect(mocks.send).not.toHaveBeenCalled();
    await mocks.after.mock.calls[0][0]();
    expect(mocks.send).toHaveBeenCalledOnce();
  });
});
