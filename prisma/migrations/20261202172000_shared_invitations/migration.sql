ALTER TABLE "Invitation" ADD COLUMN "shared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "maxUses" INTEGER,
ADD COLUMN "useCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_capacity_check" CHECK ("useCount" >= 0 AND ("maxUses" IS NULL OR ("maxUses" > 0 AND "useCount" <= "maxUses")));
