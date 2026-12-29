-- CreateTable
CREATE TABLE "PracticeReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "intervalIndex" INTEGER NOT NULL DEFAULT -1,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "wrongCount" INTEGER NOT NULL DEFAULT 0,
    "lastReviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PracticeReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PracticeReview_userId_dueAt_idx" ON "PracticeReview"("userId", "dueAt");

-- CreateIndex
CREATE INDEX "PracticeReview_questionId_idx" ON "PracticeReview"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "PracticeReview_userId_questionId_key" ON "PracticeReview"("userId", "questionId");

-- AddForeignKey
ALTER TABLE "PracticeReview" ADD CONSTRAINT "PracticeReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticeReview" ADD CONSTRAINT "PracticeReview_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "QuizQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
