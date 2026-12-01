-- Payment reminders now go by e-mail (Meta requires business documents to send
-- WhatsApp messages). Reminders still queued for WhatsApp would never be sent.
UPDATE "Notification" SET "status" = 'CANCELLED' WHERE "status" = 'PENDING';

-- From now on it holds the participant's e-mail; older reminders keep the
-- WhatsApp number they were addressed to.
ALTER TABLE "Notification" RENAME COLUMN "recipientWhatsapp" TO "recipient";
