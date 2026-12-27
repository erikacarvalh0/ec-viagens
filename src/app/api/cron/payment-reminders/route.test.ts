import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  schedule: vi.fn(async (): Promise<{ scheduled: number; withoutLink?: string[] }> => ({ scheduled: 0, withoutLink: [] })),
  record: vi.fn(async () => undefined),
  toReview: vi.fn(async () => 0),
  alert: vi.fn(),
}));
vi.mock("@/features/notifications/stale", () => ({ countRemindersToReview: mocks.toReview }));
vi.mock("@/lib/operator-alert", () => ({ alertOperator: mocks.alert }));
vi.mock("@/features/notifications/cron-runs", () => ({ recordCronRun: mocks.record }));
vi.mock("@/features/notifications/dispatch", () => ({
  dispatchDuePaymentReminders: mocks.dispatch,
}));
vi.mock("@/features/notifications/monthly", () => ({
  scheduleMonthlyReminders: mocks.schedule,
}));

import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  mocks.record.mockClear();
  mocks.alert.mockClear();
});

describe("payment reminder cron", () => {
  it("rejects missing configuration", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await GET(new Request("http://localhost/api/cron/payment-reminders"));
    expect(response.status).toBe(503);
  });

  it("rejects unauthorized calls", async () => {
    vi.stubEnv("CRON_SECRET", "expected");
    const response = await GET(new Request("http://localhost/api/cron/payment-reminders"));
    expect(response.status).toBe(401);
    expect(mocks.schedule).not.toHaveBeenCalled();
    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it("queues the day's monthly reminders, then dispatches, when authorized", async () => {
    vi.stubEnv("CRON_SECRET", "expected");
    const order: string[] = [];
    mocks.schedule.mockImplementationOnce(async () => { order.push("schedule"); return { scheduled: 3 }; });
    mocks.dispatch.mockImplementationOnce(async () => { order.push("dispatch"); return { processed: 3 }; });
    const response = await GET(new Request("http://localhost/api/cron/payment-reminders", {
      headers: { Authorization: "Bearer expected" },
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ scheduled: 3, processed: 3, withoutLink: 0 });
    expect(order).toEqual(["schedule", "dispatch"]);
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.record).toHaveBeenCalledWith(expect.objectContaining({
      job: "payment-reminders",
      status: "SUCCEEDED",
      disabled: false,
      scheduled: 3,
      sent: 3,
      chargesWithoutLink: [],
    }));
  });

  it("records charges left out for lacking a payment link", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("CRON_SECRET", "expected");
    mocks.schedule.mockResolvedValueOnce({ scheduled: 0, withoutLink: ["charge-1"] });
    mocks.dispatch.mockResolvedValueOnce({ processed: 0 });
    const response = await GET(new Request("http://localhost/api/cron/payment-reminders", { headers: { Authorization: "Bearer expected" } }));
    expect(await response.json()).toEqual({ scheduled: 0, processed: 0, withoutLink: 1 });
    expect(mocks.record).toHaveBeenCalledWith(expect.objectContaining({ status: "SUCCEEDED", chargesWithoutLink: ["charge-1"] }));
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({ event: "reminder_skipped_without_link", chargeIds: ["charge-1"] });
    expect(mocks.alert).toHaveBeenCalledWith({ event: "reminder_skipped_without_link", detail: "total: 1" });
    warn.mockRestore();
  });

  it("alerts the operator while reminders wait for review", async () => {
    vi.stubEnv("CRON_SECRET", "expected");
    mocks.dispatch.mockResolvedValueOnce({ processed: 0 });
    mocks.toReview.mockResolvedValueOnce(2);
    await GET(new Request("http://localhost/api/cron/payment-reminders", { headers: { Authorization: "Bearer expected" } }));
    expect(mocks.alert).toHaveBeenCalledWith({ event: "reminder_review_required", detail: "total: 2" });
  });

  it("records a run with sending turned off", async () => {
    vi.stubEnv("CRON_SECRET", "expected");
    mocks.schedule.mockResolvedValueOnce({ scheduled: 0 });
    mocks.dispatch.mockResolvedValueOnce({ processed: 0, disabled: true });
    await GET(new Request("http://localhost/api/cron/payment-reminders", { headers: { Authorization: "Bearer expected" } }));
    expect(mocks.record).toHaveBeenCalledWith(expect.objectContaining({ status: "SUCCEEDED", disabled: true, chargesWithoutLink: [] }));
  });
  it("correlates operational failures without logging private details", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("CRON_SECRET", "expected");
    mocks.dispatch.mockRejectedValueOnce(new Error("private details"));
    const response = await GET(new Request("http://localhost/api/cron/payment-reminders", { headers: { Authorization: "Bearer expected" } }));
    expect(response.status).toBe(500);
    const event = JSON.parse(String(warn.mock.calls[0][0]));
    expect(event).toMatchObject({ requestId: response.headers.get("x-request-id"), status: 500 });
    expect(JSON.stringify(event)).not.toContain("private details");
    expect(mocks.alert).toHaveBeenCalledWith({ event: "reminder_processing_failed" });
    expect(mocks.record).toHaveBeenCalledWith(expect.objectContaining({
      status: "FAILED",
      requestId: response.headers.get("x-request-id"),
      error: expect.any(Error),
    }));
    warn.mockRestore();
  });
});
