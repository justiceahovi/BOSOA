import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";

export default async function StudentDashboard() {
  const session = await getServerSession(authOptions);
  
  if (!session || (session.user as any).role !== "STUDENT") {
    redirect("/login");
  }

  const studentId = (session.user as any).id;

  const assignments = await prisma.quizAssignment.findMany({
    where: { studentId },
    include: {
      quiz: true
    },
    orderBy: { dueDate: "asc" }
  });

  const attempts = await prisma.attempt.findMany({
    where: { studentId },
  });

  const assignedNotStarted = assignments.filter(a => !attempts.find(att => att.quizId === a.quizId));
  const inProgress = attempts.filter(att => att.status === "IN_PROGRESS");
  const completed = attempts.filter(att => att.status === "SUBMITTED" || att.status === "GRADED");

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Student Dashboard</h1>
        <LogoutButton />
      </div>
      
      <p className="mb-8 text-gray-600">Welcome to your dashboard. Here you can see your assigned quizzes and track your progress.</p>

      <div className="space-y-8">
        {/* In Progress */}
        {inProgress.length > 0 && (
          <div>
            <h2 className="text-2xl font-semibold mb-4 text-orange-600">In Progress</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {inProgress.map(attempt => {
                const assignment = assignments.find(a => a.quizId === attempt.quizId);
                const quiz = assignment?.quiz;
                return (
                  <div key={attempt.id} className="bg-white border rounded-lg shadow p-6 border-l-4 border-l-orange-500">
                    <h3 className="font-bold text-lg mb-1">{quiz?.title || "Unknown Quiz"}</h3>
                    <p className="text-sm text-gray-500 mb-4">{quiz?.subject} - {quiz?.topic}</p>
                    <Link 
                      href={`/student/attempt/${attempt.id}`}
                      className="block text-center w-full py-2 bg-orange-600 text-white rounded hover:bg-orange-700 transition"
                    >
                      Resume Attempt
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Not Started */}
        <div>
          <h2 className="text-2xl font-semibold mb-4 text-blue-600">Assigned Quizzes</h2>
          {assignedNotStarted.length === 0 ? (
            <p className="text-gray-500 italic bg-gray-50 p-4 border rounded">You have no new assigned quizzes.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignedNotStarted.map(assignment => {
                const quiz = assignment.quiz;
                return (
                  <div key={assignment.id} className="bg-white border rounded-lg shadow p-6 border-l-4 border-l-blue-500 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-lg mb-1">{quiz.title}</h3>
                      <p className="text-sm text-gray-500 mb-2">{quiz.subject} - {quiz.topic}</p>
                      <div className="flex gap-2 text-xs text-gray-500 mb-4">
                        <span className="bg-gray-100 px-2 py-1 rounded">{quiz.numQuestions} Questions</span>
                        {quiz.timeLimitMinutes && (
                          <span className="bg-gray-100 px-2 py-1 rounded">{quiz.timeLimitMinutes} Mins</span>
                        )}
                      </div>
                    </div>
                    
                    {/* Form to start attempt */}
                    <form action={`/api/attempts`} method="POST">
                      <input type="hidden" name="quizId" value={quiz.id} />
                      <button 
                        type="submit"
                        className="w-full py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                      >
                        Start Quiz
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Completed */}
        {completed.length > 0 && (
          <div>
            <h2 className="text-2xl font-semibold mb-4 text-green-600">Attempt History</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {completed.map(attempt => {
                const assignment = assignments.find(a => a.quizId === attempt.quizId);
                const quiz = assignment?.quiz;
                const percent = (attempt.score !== null && attempt.maxScore) 
                  ? Math.round((attempt.score / attempt.maxScore) * 100) 
                  : null;

                return (
                  <div key={attempt.id} className="bg-white border rounded-lg shadow p-6 border-l-4 border-l-green-500 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-bold text-lg leading-tight w-2/3">{quiz?.title || "Unknown Quiz"}</h3>
                        {percent !== null && (
                          <span className={`px-2 py-1 text-sm font-bold rounded-full ${percent >= 70 ? 'bg-green-100 text-green-800' : percent >= 40 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {percent}%
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 mb-4">{quiz?.subject} - {quiz?.topic}</p>
                      
                      <div className="text-sm text-gray-600 mb-4 space-y-1">
                        <p>Score: <strong>{attempt.score !== null ? `${attempt.score} / ${attempt.maxScore}` : 'Pending'}</strong></p>
                        <p>Status: <span className={attempt.status === 'GRADED' ? 'text-green-600 font-semibold' : 'text-yellow-600 font-semibold'}>{attempt.status === 'GRADED' ? 'Fully Graded' : 'Pending Review'}</span></p>
                        {attempt.submittedAt && <p>Submitted: {attempt.submittedAt.toLocaleDateString()}</p>}
                      </div>
                    </div>
                    
                    <Link 
                      href={`/student/attempt/${attempt.id}`}
                      className="w-full text-center py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition block"
                    >
                      View Full Results
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
