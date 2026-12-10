import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { cronRun: { create: mocks.create } } }));

import { errorKind, recordCronRun } from "./cron-runs";

const run = { job: "payment-reminders", requestId: "req-1", startedAt: new Date("2026-12-09T15:00:00Z") };

describe("cron runs", () => {
  beforeEach(() => mocks.create.mockReset().mockResolvedValue({}));

  it("stores a run with its finish time", async () => {
    await recordCronRun({ ...run, status: "SUCCEEDED", scheduled: 2, sent: 2, chargesWithoutLink: ["charge-1"] });
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ ...run, status: "SUCCEEDED", scheduled: 2, sent: 2, chargesWithoutLink: ["charge-1"], error: null, finishedAt: expect.any(Date) }),
    });
  });

  it("stores only the error's class, never its message", async () => {
    await recordCronRun({ ...run, status: "FAILED", error: new TypeError("ana@example.test") });
    const { data } = mocks.create.mock.calls[0][0];
    expect(data.error).toBe("TypeError");
    expect(JSON.stringify(data)).not.toContain("ana@example.test");
  });

  it("keeps the Prisma error code", () => {
    const error = new Prisma.PrismaClientKnownRequestError("secret", { code: "P2021", clientVersion: "6" });
    expect(errorKind(error)).toBe("PrismaClientKnownRequestError P2021");
  });

  it("does not throw when the run cannot be stored", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.create.mockRejectedValueOnce(new Error("db down"));
    await expect(recordCronRun({ ...run, status: "SUCCEEDED" })).resolves.toBeUndefined();
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({ event: "cron_run_not_recorded", requestId: "req-1" });
    warn.mockRestore();
  });
});
