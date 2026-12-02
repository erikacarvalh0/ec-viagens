import { Overview } from "@/features/dashboard/Overview";
import { loadOverview } from "@/features/dashboard/summary";
import { Dashboard } from "@/features/trips/Dashboard";
import { brazilDate } from "@/lib/dates";
import { requireUserId } from "@/lib/session";

export default async function DashboardPage() {
  const userId = await requireUserId();
  const today = brazilDate(new Date());
  const data = await loadOverview(userId, today);
  // Without active trips, the first-visit state of the trip list (layout 05).
  if (data.kind === "empty") return <Dashboard trips={[]} view="overview" today={today} />;
  return <Overview data={data} today={today} />;
}
