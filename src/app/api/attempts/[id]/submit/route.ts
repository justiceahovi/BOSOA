import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const studentId = (session.user as any).id;
    const resolvedParams = await params;
    const attemptId = resolvedParams.id;

    // Verify attempt belongs to student and is in progress
    const attempt = await prisma.attempt.findUnique({
      where: { id: attemptId },
      include: {
        answers: {
          include: {
            question: true
          }
        }
      }
    });

    if (!attempt || attempt.studentId !== studentId) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (attempt.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Attempt already submitted" }, { status: 400 });
    }

    // Auto-grade MCQ and TRUE_FALSE answers
    let runningScore = 0;

    for (const answer of attempt.answers) {
      const question = answer.question;
      if (question.type === "MCQ" || question.type === "TRUE_FALSE") {
        const isCorrect = answer.studentAnswer === question.correctAnswer;
        if (isCorrect) {
          runningScore += 1;
        }

        await prisma.answer.update({
          where: { id: answer.id },
          data: { isCorrect }
        });
      }
    }

    const maxScore = JSON.parse(attempt.questionOrder).length;

    // Mark as submitted and save partial score
    await prisma.attempt.update({
      where: { id: attemptId },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        score: runningScore,
        maxScore: maxScore
      }
    });

    return NextResponse.json({ success: true, score: runningScore, maxScore: maxScore });
  } catch (error) {
    console.error("Submit error:", error);
    return NextResponse.json({ error: "Submission failed" }, { status: 500 });
  }
}
