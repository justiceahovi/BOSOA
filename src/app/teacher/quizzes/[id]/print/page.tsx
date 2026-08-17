"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";

export default function PrintQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [quiz, setQuiz] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        const res = await fetch(`/api/quizzes/${id}`);
        if (!res.ok) throw new Error("Failed to load quiz");
        const data = await res.json();
        setQuiz(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchQuiz();
  }, [id]);

  if (loading) return <div className="p-8 text-center print:hidden">Loading quiz...</div>;
  if (error) return <div className="p-8 text-red-600 print:hidden">Error: {error}</div>;
  if (!quiz) return <div className="p-8 text-center print:hidden">Quiz not found.</div>;

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white text-black font-sans">
      {/* Non-printable controls */}
      <div className="print:hidden p-6 bg-white shadow-sm border-b flex justify-between items-center mb-8 max-w-5xl mx-auto rounded-b-lg">
        <div className="flex items-center space-x-4">
          <Link href={`/teacher/quizzes/${id}`} className="text-blue-600 hover:underline">
            &larr; Back to Editor
          </Link>
          <div className="h-6 w-px bg-gray-300"></div>
          <label className="flex items-center space-x-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={showAnswers}
              onChange={(e) => setShowAnswers(e.target.checked)}
              className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
            />
            <span>Show Answers</span>
          </label>
        </div>
        <button
          onClick={() => window.print()}
          className="px-6 py-2 bg-blue-600 text-white font-semibold rounded hover:bg-blue-700 transition flex items-center space-x-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          <span>Print Document</span>
        </button>
      </div>

      {/* Printable Area */}
      <div className="max-w-4xl mx-auto bg-white p-8 sm:p-12 print:p-0 print:max-w-none print:shadow-none shadow-sm rounded-lg mb-8">

        {/* Header */}
        <div className="border-b-2 border-gray-800 pb-6 mb-8">
          <h1 className="text-3xl font-bold mb-2 text-center">{quiz.title}</h1>
          <div className="flex justify-between text-gray-700 mt-4 text-sm font-medium">
            <p>Subject: {quiz.subject}</p>
            <p>Topic: {quiz.topic}</p>
            <p>Difficulty: {quiz.difficulty}</p>
          </div>
          <div className="mt-6 flex justify-between items-end border-t border-gray-200 pt-6">
            <div className="flex-1 mr-4">
              <label className="block text-gray-600 text-sm font-bold mb-1">Student Name:</label>
              <div className="border-b border-gray-400 h-6 w-full max-w-sm"></div>
            </div>
            <div className="flex-1 mr-4">
              <label className="block text-gray-600 text-sm font-bold mb-1">Date:</label>
              <div className="border-b border-gray-400 h-6 w-full max-w-[150px]"></div>
            </div>
            <div className="flex-1">
              <label className="block text-gray-600 text-sm font-bold mb-1">Score:</label>
              <div className="border-b border-gray-400 h-6 w-full max-w-[100px]"></div>
            </div>
          </div>
        </div>

        {/* Answer Key Badge */}
        {showAnswers && (
          <div className="mb-8 p-3 bg-blue-100 border-2 border-blue-600 text-blue-800 font-bold text-center rounded print:border-black print:text-black print:bg-white uppercase tracking-widest">
            — With Answers —
          </div>
        )}

        {/* Questions */}
        <div className="space-y-10">
          {quiz.questions?.length > 0 ? (
            quiz.questions.map((q: any, index: number) => {
              let options = [];
              if (q.type === "MCQ" && q.options) {
                try {
                  options = JSON.parse(q.options);
                } catch (e) { }
              }

              return (
                <div key={q.id} className="print:break-inside-avoid">
                  <div className="flex mb-4">
                    <span className="font-bold text-lg mr-3 min-w-[28px]">{index + 1}.</span>
                    <p className="text-lg flex-1">{q.text}</p>
                  </div>

                  <div className="ml-10">
                    {/* MCQ Options */}
                    {q.type === "MCQ" && (
                      <div className="space-y-3 mt-4">
                        {options.map((opt: string, i: number) => {
                          const isCorrect = showAnswers && opt === q.correctAnswer;
                          const letter = String.fromCharCode(65 + i); // A, B, C, D
                          return (
                            <div key={i} className="flex items-start">
                              <span className={`mr-3 mt-0.5 inline-flex items-center justify-center w-6 h-6 border rounded-full text-sm font-medium ${isCorrect ? 'bg-black text-white border-black print:bg-gray-300 print:text-black' : 'border-gray-500'}`}>
                                {letter}
                              </span>
                              <span className={`text-base ${isCorrect ? 'font-bold underline print:no-underline' : ''}`}>{opt}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* True/False Options */}
                    {q.type === "TRUE_FALSE" && (
                      <div className="space-y-3 mt-4">
                        {["True", "False"].map((opt) => {
                          const isCorrect = showAnswers && opt === q.correctAnswer;
                          return (
                            <div key={opt} className="flex items-center">
                              <span className={`mr-3 inline-flex items-center justify-center w-5 h-5 border rounded-sm ${isCorrect ? 'bg-black border-black text-white print:bg-gray-300 print:text-black' : 'border-gray-500'}`}>
                                {isCorrect && <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                              </span>
                              <span className={`text-base ${isCorrect ? 'font-bold' : ''}`}>{opt}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Short Answer Space */}
                    {q.type === "SHORT_ANSWER" && !showAnswers && (
                      <div className="mt-6 space-y-8">
                        <div className="border-b border-gray-400 w-full"></div>
                        <div className="border-b border-gray-400 w-full"></div>
                        <div className="border-b border-gray-400 w-full"></div>
                      </div>
                    )}

                    {/* Answer Key Information */}
                    {showAnswers && (
                      <div className="mt-6 p-4 bg-gray-100 border-l-4 border-blue-500 rounded print:border-black print:bg-white print:border-2">
                        <div className="font-bold text-blue-900 print:text-black mb-1">
                          Correct Answer: <span className="font-normal">{q.correctAnswer}</span>
                        </div>
                        {q.explanation && (
                          <div className="text-sm text-gray-700 print:text-black mt-2">
                            <strong>Explanation:</strong> {q.explanation}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-center italic text-gray-500">No questions in this quiz.</p>
          )}
        </div>
      </div>
    </div>
  );
}
