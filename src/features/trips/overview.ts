type OverviewCharge = {
  amountCents: number;
  status: "PENDING" | "PAID" | "OVERDUE" | "CANCELLED" | "REFUNDED";
  /** Installments already paid of a charge that is not fully paid yet. */
  paidCents?: number;
};

export function buildTripOverview({ memberCount, photoCount, charges }: {
  memberCount: number;
  photoCount: number;
  charges: OverviewCharge[];
}) {
  const summary = { memberCount, photoCount, totalCents: 0, paidCents: 0, outstandingCents: 0, overdueCount: 0 };
  for (const charge of charges) {
    if (charge.status === "CANCELLED" || charge.status === "REFUNDED") continue;
    summary.totalCents += charge.amountCents;
    const paid = charge.status === "PAID" ? charge.amountCents : Math.min(charge.paidCents ?? 0, charge.amountCents);
    summary.paidCents += paid;
    summary.outstandingCents += charge.amountCents - paid;
    if (charge.status === "OVERDUE") summary.overdueCount++;
  }
  return summary;
}
