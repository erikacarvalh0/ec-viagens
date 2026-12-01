-- Charges become Asaas payment links: the participant chooses Pix, boleto or card
-- and the number of installments (up to the plan's limit) on the Asaas page.

-- AlterTable
ALTER TABLE "PaymentPlan" ADD COLUMN "maxInstallments" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Charge" ADD COLUMN "asaasPaymentLinkId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Charge_asaasPaymentLinkId_key" ON "Charge"("asaasPaymentLinkId");

-- CreateTable
CREATE TABLE "ChargeInstallment" (
    "id" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "asaasPaymentId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "status" "ChargeStatus" NOT NULL,
    "paidAt" TIMESTAMP(3),
    "invoiceUrl" TEXT,

    CONSTRAINT "ChargeInstallment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChargeInstallment_asaasPaymentId_key" ON "ChargeInstallment"("asaasPaymentId");

-- CreateIndex
CREATE INDEX "ChargeInstallment_chargeId_idx" ON "ChargeInstallment"("chargeId");

-- AddForeignKey
ALTER TABLE "ChargeInstallment" ADD CONSTRAINT "ChargeInstallment_chargeId_fkey" FOREIGN KEY ("chargeId") REFERENCES "Charge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep payments issued before payment links as single installments.
INSERT INTO "ChargeInstallment" ("id", "chargeId", "asaasPaymentId", "number", "amountCents", "dueAt", "status", "paidAt", "invoiceUrl")
SELECT gen_random_uuid()::text, "id", "asaasPaymentId", 1, "amountCents", "dueAt", "status", "paidAt", "paymentUrl"
FROM "Charge"
WHERE "asaasPaymentId" IS NOT NULL;

-- DropIndex
DROP INDEX "Charge_asaasPaymentId_key";

-- AlterTable
ALTER TABLE "Charge" DROP COLUMN "asaasPaymentId";

-- The payment page collects the payer's CPF, so the profile no longer stores it.
-- DropIndex
DROP INDEX "User_asaasCustomerId_key";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "asaasCustomerId",
DROP COLUMN "cpf";
