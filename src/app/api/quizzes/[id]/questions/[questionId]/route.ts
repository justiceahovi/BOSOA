import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string, questionId: string }> }) {
  const { id, questionId } = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz || quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Quiz not found or unauthorized" }, { status: 404 });
    }

    const body = await req.json();
    const { type, text, options, correctAnswer, explanation, difficulty, order } = body;

    const data: any = {};
    if (type !== undefined) data.type = type;
    if (text !== undefined) data.text = text;
    if (options !== undefined) data.options = options ? JSON.stringify(options) : null;
    if (correctAnswer !== undefined) data.correctAnswer = correctAnswer;
    if (explanation !== undefined) data.explanation = explanation;
    if (difficulty !== undefined) data.difficulty = difficulty;

    // Handle order swapping if needed
    if (order !== undefined) {
      const currentQuestion = await prisma.question.findUnique({ where: { id: questionId } });
      if (currentQuestion && currentQuestion.order !== order) {
        // Find the question that currently has the new order and swap them
        const otherQuestion = await prisma.question.findFirst({
          where: { quizId: id, order: order }
        });
        
        if (otherQuestion) {
          await prisma.question.update({
            where: { id: otherQuestion.id },
            data: { order: currentQuestion.order }
          });
        }
        data.order = order;
      }
    }

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data
    });

    // If quiz is published and question becomes invalid, we could either unpublish or block it.
    // However, we'll let the user update it, but they should ensure it has a correct answer.

    return NextResponse.json({ success: true, question: updatedQuestion });
  } catch (error: any) {
    console.error("Question update error:", error);
    return NextResponse.json({ error: "Failed to update question" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string, questionId: string }> }) {
  const { id, questionId } = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz || quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Quiz not found or unauthorized" }, { status: 404 });
    }

    const questionToDelete = await prisma.question.findUnique({ where: { id: questionId } });
    if (!questionToDelete) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    await prisma.question.delete({
      where: { id: questionId }
    });

    // Decrement order for subsequent questions
    await prisma.question.updateMany({
      where: {
        quizId: id,
        order: { gt: questionToDelete.order }
      },
      data: {
        order: { decrement: 1 }
      }
    });

    // Update numQuestions
    await prisma.quiz.update({
      where: { id },
      data: { numQuestions: { decrement: 1 } }
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Question delete error:", error);
    return NextResponse.json({ error: "Failed to delete question" }, { status: 500 });
  }
}
