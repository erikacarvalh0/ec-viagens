-- Trip pages are addressed by a slug of the trip name instead of the trip ID.
ALTER TABLE "Trip" ADD COLUMN "slug" TEXT;

-- Approximates slugify() in src/features/trips/slug.ts: no accents, lowercase,
-- runs of other characters become "-", at most 60 characters, "viagem" if empty.
WITH bases AS (
  SELECT
    "id",
    "createdAt",
    COALESCE(NULLIF(
      trim(BOTH '-' FROM left(trim(BOTH '-' FROM regexp_replace(
        lower(translate(
          "name",
          'áàâãäåéèêëíìîïóòôõöúùûüçñýÿÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑÝ',
          'aaaaaaeeeeiiiiooooouuuucnyyaaaaaaeeeeiiiiooooouuuucny'
        )),
        '[^a-z0-9]+', '-', 'g'
      )), 60)),
      ''
    ), 'viagem') AS "base"
  FROM "Trip"
),
numbered AS (
  SELECT "id", "base", row_number() OVER (PARTITION BY "base" ORDER BY "createdAt", "id") AS "n"
  FROM bases
)
UPDATE "Trip" AS trip
SET "slug" = CASE WHEN numbered."n" = 1 THEN numbered."base" ELSE numbered."base" || '-' || numbered."n" END
FROM numbered
WHERE trip."id" = numbered."id";

ALTER TABLE "Trip" ALTER COLUMN "slug" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Trip_slug_key" ON "Trip"("slug");
