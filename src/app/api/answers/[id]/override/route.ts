import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "TEACHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const teacherId = (session.user as any).id;
    const resolvedParams = await params;
    const answerId = resolvedParams.id;

    const body = await req.json();
    const { teacherOverrideScore, teacherOverrideNote } = body;

    if (teacherOverrideScore === undefined || teacherOverrideScore === null) {
      return NextResponse.json({ error: "Missing override score" }, { status: 400 });
    }

    // Verify answer exists and belongs to a quiz created by this teacher
    const answer = await prisma.answer.findUnique({
      where: { id: answerId },
      include: {
        attempt: {
          include: {
            quiz: true,
            answers: {
              include: {
                question: true
              }
            }
          }
        }
      }
    });

    if (!answer || answer.attempt.quiz.teacherId !== teacherId) {
      return NextResponse.json({ error: "Answer not found or unauthorized" }, { status: 404 });
    }

    // Update the answer with the override
    await prisma.answer.update({
      where: { id: answerId },
      data: {
        teacherOverrideScore: parseFloat(teacherOverrideScore),
        teacherOverrideNote: teacherOverrideNote || null,
      }
    });

    // Recalculate Attempt score
    // Get updated answers
    const attempt = await prisma.attempt.findUnique({
      where: { id: answer.attemptId },
      include: {
        answers: {
          include: {
            question: true
          }
        }
      }
    });

    if (!attempt) {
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

    // Mark as GRADED and save new score
    await prisma.attempt.update({
      where: { id: answer.attemptId },
      data: {
        score: runningScore,
        status: "GRADED", // Mark as fully graded since teacher has reviewed
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Override error:", error);
    return NextResponse.json({ error: "Override failed" }, { status: 500 });
  }
}
