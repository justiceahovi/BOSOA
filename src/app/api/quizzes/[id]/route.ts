import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const quiz = await prisma.quiz.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { order: "asc" }
      },
      assignments: true
    }
  });

  if (!quiz || quiz.teacherId !== (session.user as any).id) {
    return NextResponse.json({ error: "Quiz not found or unauthorized" }, { status: 404 });
  }

  return NextResponse.json(quiz);
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: { questions: true }
    });

    if (!quiz || quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Quiz not found or unauthorized" }, { status: 404 });
    }

    const body = await req.json();
    
    // Validations for publish state
    if (body.isPublished === true) {
      if (quiz.questions.length === 0) {
        return NextResponse.json({ error: "Cannot publish a quiz with no questions." }, { status: 400 });
      }
      
      const missingAnswers = quiz.questions.filter(q => !q.correctAnswer || q.correctAnswer.trim() === "");
      if (missingAnswers.length > 0) {
        return NextResponse.json({ error: "Cannot publish. All questions must have a correct answer." }, { status: 400 });
      }
    }

    // Update the quiz
    const data: any = {};
    if (body.title !== undefined) data.title = body.title;
    if (body.subject !== undefined) data.subject = body.subject;
    if (body.topic !== undefined) data.topic = body.topic;
    if (body.difficulty !== undefined) data.difficulty = body.difficulty;
    if (body.timeLimitMinutes !== undefined) data.timeLimitMinutes = body.timeLimitMinutes === null ? null : parseInt(body.timeLimitMinutes, 10);
    if (body.isPublished !== undefined) data.isPublished = body.isPublished;

    const updatedQuiz = await prisma.quiz.update({
      where: { id },
      data
    });

    return NextResponse.json({ success: true, quiz: updatedQuiz });
  } catch (error: any) {
    console.error("Quiz update error:", error);
    return NextResponse.json({ error: "Failed to update quiz" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz || quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Quiz not found or unauthorized" }, { status: 404 });
    }

    // Delete questions first
    await prisma.question.deleteMany({
      where: { quizId: id }
    });

    // Delete the quiz
    await prisma.quiz.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Quiz delete error:", error);
    return NextResponse.json({ error: "Failed to delete quiz" }, { status: 500 });
  }
}
