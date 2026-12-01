import { redirect } from "next/navigation";

type PageProps = { params: Promise<{ tripSlug: string }> };

export default async function TripPage({ params }: PageProps) {
  const { tripSlug } = await params;
  redirect(`/trips/${encodeURIComponent(tripSlug)}/overview`);
}
