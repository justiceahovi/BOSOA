import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function QuizAttemptsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  
  if (!session || (session.user as any).role !== "TEACHER") {
    redirect("/login");
  }

  const { id } = await params;

  const quiz = await prisma.quiz.findUnique({
    where: { id },
    include: {
      _count: {
        select: { assignments: true }
      },
      attempts: {
        include: {
          student: true,
        },
        orderBy: { startedAt: "desc" }
      }
    }
  });

  if (!quiz || quiz.teacherId !== (session.user as any).id) {
    return <div className="p-8">Quiz not found or unauthorized</div>;
  }

  // Calculate stats
  const submittedAttempts = quiz.attempts.filter(a => a.status === "SUBMITTED" || a.status === "GRADED");
  const completionRate = quiz._count.assignments > 0 
    ? Math.round((submittedAttempts.length / quiz._count.assignments) * 100) 
    : 0;

  let totalScore = 0;
  let totalMaxScore = 0;
  submittedAttempts.forEach(a => {
    if (a.score !== null && a.maxScore !== null) {
      totalScore += a.score;
      totalMaxScore += a.maxScore;
    }
  });
  const averageScore = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

  // Per-question accuracy
  const questions = await prisma.question.findMany({
    where: { quizId: id },
    orderBy: { order: "asc" }
  });

  const answers = await prisma.answer.findMany({
    where: {
      attempt: { quizId: id, status: { in: ["SUBMITTED", "GRADED"] } }
    }
  });

  const questionStats = questions.map(q => {
    const qAnswers = answers.filter(a => a.questionId === q.id);
    let qScore = 0;
    let qMax = 0;
    
    qAnswers.forEach(a => {
      if (q.type === 'SHORT_ANSWER') {
        const score = a.teacherOverrideScore !== null ? a.teacherOverrideScore : (a.aiGradeScore || 0);
        qScore += score;
        qMax += 1; // Short answers are out of 1.0 by default in our current setup
      } else {
        qScore += a.isCorrect ? 1 : 0;
        qMax += 1;
      }
    });
    
    const accuracy = qMax > 0 ? Math.round((qScore / qMax) * 100) : 0;
    return { ...q, accuracy, totalResponses: qAnswers.length };
  });

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/dashboard" className="text-blue-600 hover:underline mb-4 inline-block">&larr; Back to Dashboard</Link>
        <h1 className="text-3xl font-bold">Analytics & Attempts: {quiz.title}</h1>
      </div>

      {/* Analytics Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white border rounded-lg shadow p-6 text-center">
          <h3 className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-2">Average Score</h3>
          <p className="text-4xl font-bold text-blue-600">{submittedAttempts.length > 0 ? `${averageScore}%` : '-'}</p>
        </div>
        <div className="bg-white border rounded-lg shadow p-6 text-center">
          <h3 className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-2">Completion Rate</h3>
          <p className="text-4xl font-bold text-green-600">{completionRate}%</p>
          <p className="text-sm text-gray-500 mt-2">{submittedAttempts.length} of {quiz._count.assignments} assigned</p>
        </div>
        <div className="bg-white border rounded-lg shadow p-6 text-center">
          <h3 className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-2">Total Attempts</h3>
          <p className="text-4xl font-bold text-purple-600">{quiz.attempts.length}</p>
        </div>
      </div>

      {/* Attempts List */}
      <h2 className="text-2xl font-bold mb-4">Student Attempts</h2>
      <div className="bg-white border rounded-lg shadow overflow-hidden mb-8">
        {quiz.attempts.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No attempts have been made for this quiz yet.
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Score</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {quiz.attempts.map((attempt) => (
                <tr key={attempt.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="font-medium text-gray-900">{attempt.student.username}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      attempt.status === 'GRADED' ? 'bg-green-100 text-green-800' :
                      attempt.status === 'SUBMITTED' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {attempt.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {attempt.score !== null ? `${attempt.score} / ${attempt.maxScore}` : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {attempt.submittedAt ? attempt.submittedAt.toLocaleDateString() : attempt.startedAt.toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    {(attempt.status === 'SUBMITTED' || attempt.status === 'GRADED') && (
                      <Link href={`/teacher/attempts/${attempt.id}`} className="text-blue-600 hover:text-blue-900">
                        Review
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Per-Question Breakdown */}
      {questionStats.length > 0 && submittedAttempts.length > 0 && (
        <div className="bg-white border rounded-lg shadow mb-8 p-6">
          <h2 className="text-xl font-bold mb-4">Per-Question Accuracy</h2>
          <div className="space-y-4">
            {questionStats.map((qs, i) => (
              <div key={qs.id}>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-medium text-gray-700 truncate w-3/4">
                    {i + 1}. {qs.text}
                  </span>
                  <span className={`text-sm font-bold ${qs.accuracy >= 70 ? 'text-green-600' : qs.accuracy >= 40 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {qs.accuracy}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full ${qs.accuracy >= 70 ? 'bg-green-500' : qs.accuracy >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${qs.accuracy}%` }}
                  ></div>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Type: {qs.type} | Difficulty: {qs.difficulty} | Responses: {qs.totalResponses}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
