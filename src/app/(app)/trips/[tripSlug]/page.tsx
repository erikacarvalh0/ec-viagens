import { redirect } from "next/navigation";

import { tripPath } from "@/features/trips/path";

type PageProps = { params: Promise<{ tripSlug: string }> };

export default async function TripPage({ params }: PageProps) {
  const { tripSlug } = await params;
  redirect(tripPath(tripSlug, "overview"));
}
