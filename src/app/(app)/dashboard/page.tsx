import { Dashboard } from "@/features/trips/Dashboard";
import { memberTrips } from "@/features/trips/member-trips";
import { brazilDate } from "@/lib/dates";
import { requireUserId } from "@/lib/session";

export default async function Page() {
  const userId = await requireUserId();
  return <Dashboard trips={await memberTrips(userId)} view="overview" today={brazilDate(new Date())} />;
}
