-- Monthly WhatsApp reminders for each charge, on the day the participant was
-- added to the plan; the participant can change the day or stop them.
ALTER TABLE "Charge" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "reminderDay" INTEGER,
ADD COLUMN "remindersStoppedAt" TIMESTAMP(3);

-- Existing charges have no creation date, so they count from today (Brazil):
-- their first monthly reminder comes a month from now.
UPDATE "Charge"
SET "reminderDay" = EXTRACT(DAY FROM ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Sao_Paulo')::INTEGER;

ALTER TABLE "Charge" ALTER COLUMN "reminderDay" SET NOT NULL;
