import { describe, expect, it } from "vitest";

import { cancelledReminderReason } from "./cancelled-reason";

const open = { status: "PENDING" as const, remindersStoppedAt: null, consented: true };

describe("cancelledReminderReason", () => {
  it("names a closed charge first", () => {
    expect(cancelledReminderReason({ ...open, status: "PAID", consented: false })).toBe("A cobrança não está mais em aberto.");
  });

  it("names reminders the participant stopped", () => {
    expect(cancelledReminderReason({ ...open, remindersStoppedAt: new Date() })).toBe("A participante parou os lembretes desta cobrança.");
  });

  it("names a withdrawn consent", () => {
    expect(cancelledReminderReason({ ...open, status: "OVERDUE", consented: false }))
      .toBe("A participante retirou a autorização de lembretes por e-mail.");
  });

  it("gives no reason when nothing explains it now", () => {
    expect(cancelledReminderReason(open)).toBeNull();
  });
});
