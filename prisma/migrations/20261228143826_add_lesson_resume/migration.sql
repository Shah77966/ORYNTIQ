-- AlterTable
ALTER TABLE "TopicProgress" ADD COLUMN     "lastMode" TEXT,
ADD COLUMN     "lastPositionAt" TIMESTAMP(3),
ADD COLUMN     "lastSection" TEXT,
ADD COLUMN     "lastVisualStep" INTEGER;
