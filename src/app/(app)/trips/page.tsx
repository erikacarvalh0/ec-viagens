import { galleryEnabled } from "@/features/photos/availability";
import { Dashboard } from "@/features/trips/Dashboard";
import { memberTrips } from "@/features/trips/member-trips";
import { requireUserId } from "@/lib/session";

export default async function TripsPage() {
  const userId = await requireUserId();
  return <Dashboard initialTrips={await memberTrips(userId)} view="trips" galleryEnabled={galleryEnabled()} />;
}
