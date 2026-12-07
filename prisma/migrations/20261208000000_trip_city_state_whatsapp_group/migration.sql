-- Optional city and state of a trip (besides the free-text place), and its WhatsApp group link.
ALTER TABLE "Trip" ADD COLUMN "state" TEXT;
ALTER TABLE "Trip" ADD COLUMN "city" TEXT;
ALTER TABLE "Trip" ADD COLUMN "whatsappGroupUrl" TEXT;
