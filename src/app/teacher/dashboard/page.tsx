import Link from "next/link";

export default function TeacherDashboard() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Teacher Dashboard</h1>
      <p className="mb-8">Welcome to the teacher area.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/teacher/materials" className="block p-6 bg-white border rounded-lg shadow hover:bg-gray-50">
          <h2 className="text-xl font-semibold mb-2">Materials</h2>
          <p className="text-gray-600">Upload and manage source materials for AI quiz generation.</p>
        </Link>
        <Link href="/teacher/quizzes" className="block p-6 bg-white border rounded-lg shadow hover:bg-gray-50">
          <h2 className="text-xl font-semibold mb-2">Quizzes</h2>
          <p className="text-gray-600">Create and manage your quizzes.</p>
        </Link>
      </div>
    </div>
  )
}
