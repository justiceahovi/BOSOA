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
    if (!session || (session.user as any).role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const studentId = (session.user as any).id;
    const resolvedParams = await params;
    const attemptId = resolvedParams.id;
    const { questionId, answer } = await req.json();

    if (!questionId || answer === undefined) {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    // Verify attempt belongs to student and is in progress
    const attempt = await prisma.attempt.findUnique({
      where: { id: attemptId }
    });

    if (!attempt || attempt.studentId !== studentId) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (attempt.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Attempt already submitted" }, { status: 400 });
    }

    // Upsert the answer
    // Prisma SQLite doesn't easily support upsert without a unique constraint on multiple fields,
    // so we find first, then create or update
    const existing = await prisma.answer.findFirst({
      where: { attemptId, questionId }
    });

    if (existing) {
      await prisma.answer.update({
        where: { id: existing.id },
        data: { studentAnswer: answer }
      });
    } else {
      await prisma.answer.create({
        data: {
          attemptId,
          questionId,
          studentAnswer: answer
        }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Autosave error:", error);
    return NextResponse.json({ error: "Autosave failed" }, { status: 500 });
  }
}
