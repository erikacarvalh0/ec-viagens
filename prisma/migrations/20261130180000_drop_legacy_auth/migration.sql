-- Login is Google-only: password login, password reset, email verification
-- and login rate limiting were removed from the application.
-- DESTRUCTIVE: drops password hashes, reset/verification tokens and rate
-- limit counters. No real users existed when this ran; nothing here is
-- needed by Google sign-in.
DROP TABLE "PasswordResetToken";
DROP TABLE "EmailVerificationToken";
DROP TABLE "RateLimitBucket";
ALTER TABLE "User" DROP COLUMN "passwordHash";
