import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const quizzes = await prisma.quiz.findMany({
    where: { teacherId: (session.user as any).id },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { questions: true }
      }
    }
  });

  return NextResponse.json(quizzes);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { title, subject, topic, difficulty, timeLimitMinutes, sourceMaterialId } = body;

    if (!title || !subject || !topic || !difficulty) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const quiz = await prisma.quiz.create({
      data: {
        teacherId: (session.user as any).id,
        title,
        subject,
        topic,
        difficulty,
        timeLimitMinutes: timeLimitMinutes ? parseInt(timeLimitMinutes, 10) : null,
        numQuestions: 0,
        sourceMaterialId: sourceMaterialId || null,
        isPublished: false,
      }
    });

    return NextResponse.json({ success: true, quiz });
  } catch (error: any) {
    console.error("Quiz creation error:", error);
    return NextResponse.json({ error: "Failed to create quiz" }, { status: 500 });
  }
}
