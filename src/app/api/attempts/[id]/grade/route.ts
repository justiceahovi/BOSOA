import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "TEACHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const attempt = await prisma.attempt.findUnique({
      where: { id },
      include: {
        quiz: true,
        answers: {
          include: {
            question: true
          }
        }
      }
    });

    if (!attempt || attempt.quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    let runningScore = 0;
    for (const ans of attempt.answers) {
      if (ans.question.type === "MCQ" || ans.question.type === "TRUE_FALSE") {
        if (ans.isCorrect) runningScore += 1;
      } else if (ans.question.type === "SHORT_ANSWER") {
        if (ans.teacherOverrideScore !== null && ans.teacherOverrideScore !== undefined) {
          runningScore += ans.teacherOverrideScore;
        } else if (ans.aiGradeScore !== null && ans.aiGradeScore !== undefined) {
          runningScore += ans.aiGradeScore;
        }
      }
    }

    await prisma.attempt.update({
      where: { id },
      data: {
        score: runningScore,
        status: "GRADED",
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Mark Graded error:", error);
    return NextResponse.json({ error: "Failed to mark as graded" }, { status: 500 });
  }
}
