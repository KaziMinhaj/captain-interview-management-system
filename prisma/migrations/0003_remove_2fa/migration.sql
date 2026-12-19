-- AlterTable
ALTER TABLE "Session" DROP COLUMN "mfaPending";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "totpEnabled",
DROP COLUMN "totpSecret",
ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
