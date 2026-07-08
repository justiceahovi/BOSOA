import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import OverrideForm from "@/components/OverrideForm";
import { MarkGradedButton } from "@/components/MarkGradedButton";

export default async function AttemptReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  
  if (!session || (session.user as any).role !== "TEACHER") {
    redirect("/login");
  }

  const { id } = await params;

  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      student: true,
      quiz: true,
      answers: {
        include: {
          question: true
        }
      }
    }
  });

  if (!attempt || attempt.quiz.teacherId !== (session.user as any).id) {
    return <div className="p-8">Attempt not found or unauthorized</div>;
  }

  // Sort answers according to the questionOrder if available, otherwise by question.order
  const questionOrder: string[] = attempt.questionOrder ? JSON.parse(attempt.questionOrder) : [];
  
  const sortedAnswers = [...attempt.answers].sort((a, b) => {
    if (questionOrder.length > 0) {
      return questionOrder.indexOf(a.questionId) - questionOrder.indexOf(b.questionId);
    }
    return a.question.order - b.question.order;
  });

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-6 flex justify-between items-start">
        <div>
          <Link href={`/teacher/quizzes/${attempt.quizId}/attempts`} className="text-blue-600 hover:underline mb-4 inline-block">&larr; Back to Quiz Attempts</Link>
          <h1 className="text-3xl font-bold mb-2">Review Attempt: {attempt.student.username}</h1>
          <div className="text-gray-600">
            Quiz: {attempt.quiz.title} | Status: <span className="font-semibold">{attempt.status}</span>
          </div>
          <div className="text-xl font-bold mt-4 p-4 bg-gray-100 rounded inline-block">
            Total Score: {attempt.score !== null ? attempt.score : '-'} / {attempt.maxScore !== null ? attempt.maxScore : '-'}
          </div>
        </div>
        
        {attempt.status !== "GRADED" && (
          <div className="mt-8">
            <MarkGradedButton attemptId={attempt.id} />
          </div>
        )}
      </div>

      <div className="space-y-8">
        {sortedAnswers.map((answer, index) => {
          const q = answer.question;
          
          let earnedScore: number | string = "-";
          if (q.type === "MCQ" || q.type === "TRUE_FALSE") {
            earnedScore = answer.isCorrect ? 1 : 0;
          } else if (q.type === "SHORT_ANSWER") {
            earnedScore = answer.teacherOverrideScore !== null 
              ? answer.teacherOverrideScore 
              : (answer.aiGradeScore !== null ? answer.aiGradeScore : "-");
          }

          return (
            <div key={answer.id} className="p-6 border rounded-lg shadow-sm bg-white">
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-lg font-medium">Question {index + 1}</h3>
                <span className="font-bold text-lg bg-gray-100 px-3 py-1 rounded">
                  Score: {earnedScore} / 1
                </span>
              </div>
              
              <div className="mb-4">
                <p className="font-semibold mb-2">{q.text}</p>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="p-3 bg-gray-50 rounded">
                    <span className="font-semibold block mb-1">Student's Answer:</span>
                    {answer.studentAnswer}
                  </div>
                  <div className="p-3 bg-green-50 rounded text-green-900">
                    <span className="font-semibold block mb-1">Correct/Model Answer:</span>
                    {q.correctAnswer}
                  </div>
                </div>
              </div>

              {q.type === "SHORT_ANSWER" && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="mb-4">
                    <h4 className="font-semibold text-gray-700 mb-1">AI Grading</h4>
                    {answer.aiGradeScore !== null ? (
                      <div>
                        <span className="inline-block bg-purple-100 text-purple-800 px-2 py-1 text-xs font-bold rounded mb-2">
                          AI Score: {answer.aiGradeScore}
                        </span>
                        <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded">
                          {answer.aiGradeFeedback}
                        </p>
                      </div>
                    ) : (
                      <span className="text-sm text-gray-500 italic">Pending AI grading...</span>
                    )}
                  </div>

                  <OverrideForm 
                    answerId={answer.id} 
                    initialScore={answer.teacherOverrideScore !== null ? answer.teacherOverrideScore : answer.aiGradeScore} 
                    initialNote={answer.teacherOverrideNote}
                    maxScore={1} 
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
