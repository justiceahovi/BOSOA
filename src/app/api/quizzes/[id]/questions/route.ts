import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: {
        _count: {
          select: { questions: true }
        }
      }
    });

    if (!quiz || quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Quiz not found or unauthorized" }, { status: 404 });
    }

    const body = await req.json();
    const { type, text, options, correctAnswer, explanation, difficulty } = body;

    if (!type || !text || !difficulty) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const newOrder = quiz._count.questions; // append to the end

    const question = await prisma.question.create({
      data: {
        quizId: id,
        type,
        text,
        options: options ? JSON.stringify(options) : null,
        correctAnswer: correctAnswer || "",
        explanation: explanation || null,
        difficulty,
        order: newOrder,
      }
    });

    // Update numQuestions on quiz
    await prisma.quiz.update({
      where: { id },
      data: { numQuestions: newOrder + 1 }
    });

    return NextResponse.json({ success: true, question });
  } catch (error: any) {
    console.error("Question creation error:", error);
    return NextResponse.json({ error: "Failed to create question" }, { status: 500 });
  }
}
