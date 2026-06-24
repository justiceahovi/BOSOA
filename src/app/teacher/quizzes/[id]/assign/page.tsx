"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AssignQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const resolvedParams = use(params);
  const quizId = resolvedParams.id;

  const [quiz, setQuiz] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [quizRes, studentsRes] = await Promise.all([
          fetch(`/api/quizzes/${quizId}`),
          fetch("/api/students")
        ]);

        if (quizRes.ok) {
          const quizData = await quizRes.json();
          setQuiz(quizData);
          
          // Pre-select students that are already assigned
          if (quizData.assignments) {
            const assignedIds = quizData.assignments.map((a: any) => a.studentId);
            setSelectedStudentIds(new Set(assignedIds));
          }
        }
        
        if (studentsRes.ok) {
          const studentsData = await studentsRes.json();
          setStudents(studentsData.students || []);
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load data.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [quizId]);

  const toggleStudent = (id: string) => {
    const newSet = new Set(selectedStudentIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedStudentIds(newSet);
  };

  const toggleAll = () => {
    if (selectedStudentIds.size === students.length) {
      // Unselect all
      setSelectedStudentIds(new Set());
    } else {
      // Select all
      setSelectedStudentIds(new Set(students.map(s => s.id)));
    }
  };

  const handleAssign = async () => {
    if (selectedStudentIds.size === 0) {
      setError("Please select at least one student.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setSuccess(false);

    try {
      const res = await fetch(`/api/quizzes/${quizId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds: Array.from(selectedStudentIds) })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to assign quiz");
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/teacher/dashboard");
      }, 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (!quiz) return <div className="p-8 text-center text-red-500">Quiz not found.</div>;

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Assign Quiz</h1>
        <Link href="/teacher/dashboard" className="text-blue-600 hover:underline">
          &larr; Back to Dashboard
        </Link>
      </div>

      <div className="bg-white border rounded-lg shadow p-6 mb-8">
        <h2 className="text-xl font-semibold mb-2">{quiz.title}</h2>
        <p className="text-gray-600 mb-4">{quiz.subject} - {quiz.topic}</p>
        
        {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm">{error}</div>}
        {success && <div className="bg-green-50 text-green-600 p-3 rounded mb-4 text-sm">Successfully assigned! Redirecting...</div>}

        <div className="mb-4 flex justify-between items-center">
          <h3 className="font-medium">Select Students</h3>
          <button 
            onClick={toggleAll}
            className="text-sm text-blue-600 hover:underline"
          >
            {selectedStudentIds.size === students.length ? "Deselect All" : "Select All"}
          </button>
        </div>

        {students.length === 0 ? (
          <div className="text-gray-500 italic p-4 border rounded bg-gray-50">
            You have no students. Go to the <Link href="/teacher/students" className="text-blue-600 underline">Students page</Link> to create some.
          </div>
        ) : (
          <div className="border rounded overflow-hidden mb-6 max-h-96 overflow-y-auto">
            <ul className="divide-y">
              {students.map(student => {
                const isAssigned = quiz.assignments?.some((a: any) => a.studentId === student.id);
                const isSelected = selectedStudentIds.has(student.id);

                return (
                  <li 
                    key={student.id} 
                    className="p-3 flex items-center hover:bg-gray-50 cursor-pointer"
                    onClick={() => toggleStudent(student.id)}
                  >
                    <input 
                      type="checkbox" 
                      checked={isSelected}
                      onChange={() => {}} // Handle by li onClick
                      className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 mr-3"
                    />
                    <div>
                      <div className="font-medium">{student.username}</div>
                      {isAssigned && <div className="text-xs text-green-600">Already Assigned</div>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <button 
          onClick={handleAssign}
          disabled={isSubmitting || students.length === 0}
          className="w-full py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:opacity-50"
        >
          {isSubmitting ? "Assigning..." : `Assign to ${selectedStudentIds.size} Student${selectedStudentIds.size !== 1 ? 's' : ''}`}
        </button>
      </div>
    </div>
  );
}
