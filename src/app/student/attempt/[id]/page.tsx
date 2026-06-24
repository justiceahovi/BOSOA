import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import QuizClient from "./QuizClient";

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  
  if (!session || (session.user as any).role !== "STUDENT") {
    redirect("/login");
  }

  const resolvedParams = await params;
  const attemptId = resolvedParams.id;
  const studentId = (session.user as any).id;

  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      quiz: {
        include: { questions: true }
      },
      answers: true
    }
  });

  if (!attempt || attempt.studentId !== studentId) {
    return <div className="p-8 text-red-500">Attempt not found or unauthorized.</div>;
  }

  if (attempt.status !== "IN_PROGRESS") {
    return (
      <div className="p-8 max-w-3xl mx-auto text-center">
        <h1 className="text-3xl font-bold mb-4">Quiz Completed</h1>
        <p className="mb-4">This attempt has already been submitted.</p>
        <a href="/student/dashboard" className="text-blue-600 hover:underline">Return to Dashboard</a>
      </div>
    );
  }

  // Parse the randomized question order
  let questionOrder: string[] = [];
  try {
    questionOrder = JSON.parse(attempt.questionOrder);
  } catch (e) {
    console.error("Failed to parse question order", e);
  }

  // Map questions into the randomized order
  const orderedQuestions = questionOrder.map(qid => 
    attempt.quiz.questions.find(q => q.id === qid)
  ).filter(Boolean) as any[];

  return (
    <QuizClient 
      attempt={attempt} 
      quiz={attempt.quiz} 
      questions={orderedQuestions} 
      initialAnswers={attempt.answers}
    />
  );
}
