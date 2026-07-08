import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Helper to shuffle an array
function shuffleArray<T>(array: T[]): T[] {
  const newArr = [...array];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const studentId = (session.user as any).id;
    
    // Parse depending on if it's a form submission or JSON
    const contentType = req.headers.get("content-type") || "";
    let quizId: string;
    
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const formData = await req.formData();
      quizId = formData.get("quizId") as string;
    } else {
      const json = await req.json();
      quizId = json.quizId;
    }

    if (!quizId) {
      return NextResponse.json({ error: "Quiz ID required" }, { status: 400 });
    }

    // Verify assignment
    const assignment = await prisma.quizAssignment.findFirst({
      where: { quizId, studentId }
    });

    if (!assignment) {
      return NextResponse.json({ error: "Quiz not assigned to you" }, { status: 403 });
    }

    // Check if attempt already exists
    const existingAttempt = await prisma.attempt.findFirst({
      where: { quizId, studentId }
    });

    let attemptId: string;

    if (existingAttempt) {
      attemptId = existingAttempt.id;
    } else {
      // Create new attempt
      const questions = await prisma.question.findMany({
        where: { quizId },
        select: { id: true }
      });

      const questionOrder = shuffleArray(questions.map(q => q.id));

      const newAttempt = await prisma.attempt.create({
        data: {
          quizId,
          studentId,
          status: "IN_PROGRESS",
          questionOrder: JSON.stringify(questionOrder)
        }
      });
      attemptId = newAttempt.id;
    }

    // Redirect to attempt page
    return NextResponse.redirect(new URL(`/student/attempt/${attemptId}`, req.url), 303);

  } catch (error) {
    console.error("Error creating attempt:", error);
    return NextResponse.json({ error: "Failed to start quiz" }, { status: 500 });
  }
}
