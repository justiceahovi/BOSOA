import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";

export default async function TeacherDashboard() {
  const session = await getServerSession(authOptions);
  
  if (!session || (session.user as any).role !== "TEACHER") {
    redirect("/login");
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

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Teacher Dashboard</h1>
        <LogoutButton />
      </div>
      
      <p className="mb-8 text-gray-600">Welcome to the teacher area. Manage your materials, students, and quizzes here.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
        <Link href="/teacher/materials" className="block p-6 bg-white border rounded-lg shadow hover:bg-gray-50 transition">
          <h2 className="text-xl font-semibold mb-2">Materials</h2>
          <p className="text-gray-600">Upload and manage source materials for AI quiz generation.</p>
        </Link>
        <Link href="/teacher/students" className="block p-6 bg-white border rounded-lg shadow hover:bg-gray-50 transition">
          <h2 className="text-xl font-semibold mb-2">Students</h2>
          <p className="text-gray-600">Create student accounts and manage your roster.</p>
        </Link>
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-semibold">Your Quizzes</h2>
        <Link href="/teacher/quizzes/new" className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition">
          Create New Quiz
        </Link>
      </div>

      <div className="bg-white border rounded-lg shadow overflow-hidden">
        {quizzes.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-gray-500 bg-gray-50">
            <svg className="w-16 h-16 mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            <p className="text-lg font-medium text-gray-900 mb-1">No quizzes found</p>
            <p className="mb-4">You haven't created any quizzes yet.</p>
            <Link href="/teacher/quizzes/new" className="px-4 py-2 bg-blue-600 text-white rounded-md shadow hover:bg-blue-700 transition">
              Create New Quiz
            </Link>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subject / Topic</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Questions</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {quizzes.map((quiz) => (
                <tr key={quiz.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="font-medium text-gray-900">{quiz.title}</div>
                    <div className="text-sm text-gray-500">{quiz.difficulty}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{quiz.subject}</div>
                    <div className="text-sm text-gray-500">{quiz.topic}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {quiz._count.questions}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${quiz.isPublished ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {quiz.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    {quiz.isPublished && (
                      <>
                        <Link href={`/teacher/quizzes/${quiz.id}/assign`} className="text-green-600 hover:text-green-900 mr-4">
                          Assign
                        </Link>
                        <Link href={`/teacher/quizzes/${quiz.id}/attempts`} className="text-purple-600 hover:text-purple-900 mr-4">
                          Attempts
                        </Link>
                      </>
                    )}
                    <Link href={`/teacher/quizzes/${quiz.id}`} className="text-blue-600 hover:text-blue-900">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
