import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import QuizClient from "./QuizClient";
import Link from "next/link";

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

  if (attempt.status !== "IN_PROGRESS") {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Quiz Results</h1>
          <Link href="/student/dashboard" className="text-blue-600 hover:underline">
            Return to Dashboard
          </Link>
        </div>

        <div className="bg-white border rounded-lg shadow p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-2">{attempt.quiz.title}</h2>
          <div className="text-lg mb-2">
            Status: <span className="font-bold text-gray-700">{attempt.status === "SUBMITTED" ? "Pending Final Grades" : "Graded"}</span>
          </div>
          {attempt.score !== null && attempt.maxScore !== null && (
            <div className="text-xl">
              Score: <span className="font-bold text-blue-600">{attempt.score} / {attempt.maxScore}</span>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {orderedQuestions.map((q: any, idx: number) => {
            const answer = attempt.answers.find((a: any) => a.questionId === q.id);
            const isPending = q.type === "SHORT_ANSWER" && answer?.aiGradeScore === null && answer?.teacherOverrideScore === null;
            
            let bgClass = "bg-white";
            let borderClass = "border-gray-200";
            
            if (!isPending && answer) {
              if (q.type === "SHORT_ANSWER") {
                const earnedScore = answer.teacherOverrideScore !== null ? answer.teacherOverrideScore : answer.aiGradeScore;
                if (earnedScore === 1) {
                  bgClass = "bg-green-50";
                  borderClass = "border-green-300";
                } else if (earnedScore === 0) {
                  bgClass = "bg-red-50";
                  borderClass = "border-red-300";
                } else {
                  bgClass = "bg-yellow-50";
                  borderClass = "border-yellow-300";
                }
              } else {
                if (answer.isCorrect === true) {
                  bgClass = "bg-green-50";
                  borderClass = "border-green-300";
                } else if (answer.isCorrect === false) {
                  bgClass = "bg-red-50";
                  borderClass = "border-red-300";
                }
              }
            }

            return (
              <div key={q.id} className={`${bgClass} border ${borderClass} rounded-lg shadow p-6`}>
                <div className="flex justify-between mb-4">
                  <h3 className="font-semibold text-lg">
                    <span className="text-gray-500 mr-2">{idx + 1}.</span>
                    {q.text}
                  </h3>
                  <div>
                    {isPending ? (
                      <span className="bg-yellow-100 text-yellow-800 text-sm px-2 py-1 rounded font-medium">Pending AI Grading...</span>
                    ) : q.type === "SHORT_ANSWER" ? (
                      <span className="bg-blue-100 text-blue-800 text-sm px-2 py-1 rounded font-medium">
                        Graded: {answer?.teacherOverrideScore !== null ? answer?.teacherOverrideScore : answer?.aiGradeScore}/1
                      </span>
                    ) : answer?.isCorrect ? (
                      <span className="bg-green-100 text-green-800 text-sm px-2 py-1 rounded font-medium">Correct</span>
                    ) : (
                      <span className="bg-red-100 text-red-800 text-sm px-2 py-1 rounded font-medium">Incorrect</span>
                    )}
                  </div>
                </div>

                <div className="ml-6 space-y-2">
                  <div>
                    <span className="font-medium text-gray-600">Your Answer: </span>
                    <span className="text-gray-800">{answer?.studentAnswer || "No answer provided"}</span>
                  </div>
                  
                  {(!isPending && answer?.isCorrect === false) || (q.type === "SHORT_ANSWER" && attempt.status === "GRADED") ? (
                    <div>
                      <span className="font-medium text-gray-600">Correct Answer: </span>
                      <span className="text-gray-800">{q.correctAnswer}</span>
                    </div>
                  ) : null}

                  {q.explanation && !isPending && (
                    <div className="mt-4 text-sm text-gray-600 bg-gray-100 p-3 rounded">
                      <span className="font-semibold">Explanation: </span>
                      {q.explanation}
                    </div>
                  )}

                  {answer?.aiGradeFeedback && (
                    <div className="mt-4 text-sm text-blue-800 bg-blue-100 p-3 rounded">
                      <span className="font-semibold">AI Feedback: </span>
                      {answer.aiGradeFeedback}
                    </div>
                  )}

                  {answer?.teacherOverrideNote && (
                    <div className="mt-4 text-sm text-purple-800 bg-purple-100 p-3 rounded">
                      <span className="font-semibold">Teacher Note: </span>
                      {answer.teacherOverrideNote}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <QuizClient 
      attempt={attempt} 
      quiz={attempt.quiz} 
      questions={orderedQuestions} 
      initialAnswers={attempt.answers}
    />
  );
}
