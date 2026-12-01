import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ dispatch: vi.fn(), schedule: vi.fn(async () => ({ scheduled: 0 })) }));
vi.mock("@/features/notifications/dispatch", () => ({
  dispatchDuePaymentReminders: mocks.dispatch,
}));
vi.mock("@/features/notifications/monthly", () => ({
  scheduleMonthlyReminders: mocks.schedule,
}));

import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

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
    expect(await response.json()).toEqual({ scheduled: 3, processed: 3 });
    expect(order).toEqual(["schedule", "dispatch"]);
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
    warn.mockRestore();
  });
});
