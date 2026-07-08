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
    if (!session || (session.user as any).role !== "TEACHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const resolvedParams = await params;
    const quizId = resolvedParams.id;
    const { studentIds } = await req.json();

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return NextResponse.json({ error: "No students provided" }, { status: 400 });
    }

    // Verify quiz exists and belongs to the teacher
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId }
    });

    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    if (quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!quiz.isPublished) {
      return NextResponse.json({ error: "Cannot assign an unpublished quiz" }, { status: 400 });
    }

    // Find existing assignments for this quiz to avoid duplicates
    const existingAssignments = await prisma.quizAssignment.findMany({
      where: {
        quizId,
        studentId: { in: studentIds }
      }
    });

    const existingStudentIds = existingAssignments.map(a => a.studentId);
    const newStudentIds = studentIds.filter(id => !existingStudentIds.includes(id));

    if (newStudentIds.length === 0) {
      return NextResponse.json({ message: "All selected students are already assigned" });
    }

    // Create assignments
    await prisma.quizAssignment.createMany({
      data: newStudentIds.map(studentId => ({
        quizId,
        studentId,
      }))
    });

    return NextResponse.json({ 
      success: true, 
      assignedCount: newStudentIds.length 
    });

  } catch (error) {
    console.error("Error assigning quiz:", error);
    return NextResponse.json({ error: "Failed to assign quiz" }, { status: 500 });
  }
}
