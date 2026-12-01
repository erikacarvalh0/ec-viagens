import states from "@/features/profile/brazil-states.json";
import { citiesOf, isBrazilUf } from "@/features/profile/locations";

// Public reference data: built once per state and served from the CDN.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return states.map((state) => ({ uf: state.uf }));
}

/** The state's cities with their DDD, capital first. */
export async function GET(_request: Request, { params }: { params: Promise<{ uf: string }> }) {
  const { uf } = await params;
  if (!isBrazilUf(uf)) return new Response("Not found", { status: 404 });

  return Response.json(
    { cities: citiesOf(uf) },
    { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
  );
}
