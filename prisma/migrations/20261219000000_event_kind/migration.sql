-- CreateEnum
CREATE TYPE "EventKind" AS ENUM ('TOURNAMENT', 'PRODUCT');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "kind" "EventKind" NOT NULL DEFAULT 'TOURNAMENT';
