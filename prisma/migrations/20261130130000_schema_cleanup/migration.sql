-- Google-only accounts have no password: store NULL instead of an empty string.
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
UPDATE "User" SET "passwordHash" = NULL WHERE "passwordHash" = '';

-- Invitations are shared as links; the WhatsApp column was always ''.
ALTER TABLE "Invitation" DROP COLUMN "whatsapp";

-- Notification kind/status become enums. The casts fail (and the whole
-- migration rolls back) if any row holds a value outside the enum.
CREATE TYPE "NotificationKind" AS ENUM ('PAYMENT_REMINDER');
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'DELIVERED', 'READ', 'REVIEW_REQUIRED', 'REVIEWED', 'CANCELLED');

ALTER TABLE "Notification" ALTER COLUMN "kind" TYPE "NotificationKind" USING ("kind"::"NotificationKind");
ALTER TABLE "Notification" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Notification" ALTER COLUMN "status" TYPE "NotificationStatus" USING ("status"::"NotificationStatus");
ALTER TABLE "Notification" ALTER COLUMN "status" SET DEFAULT 'PENDING';
