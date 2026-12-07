-- Pending invitation links can be copied again, and accepted ones name who accepted.
ALTER TABLE "Invitation" ADD COLUMN "tokenCiphertext" TEXT;
ALTER TABLE "Invitation" ADD COLUMN "acceptedById" TEXT;

ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_acceptedById_fkey"
  FOREIGN KEY ("acceptedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
