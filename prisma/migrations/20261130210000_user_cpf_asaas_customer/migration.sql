-- Asaas requires a CPF to create a customer; participants fill it in their profile.
ALTER TABLE "User" ADD COLUMN "cpf" TEXT;

-- Asaas accepts duplicate customers, so the first one created is stored and reused.
ALTER TABLE "User" ADD COLUMN "asaasCustomerId" TEXT;
CREATE UNIQUE INDEX "User_asaasCustomerId_key" ON "User"("asaasCustomerId");
