"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";

export default function QuizEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [quiz, setQuiz] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  // Question Form State
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qForm, setQForm] = useState({
    type: "MCQ",
    text: "",
    options: ["", "", "", ""],
    correctAnswer: "",
    explanation: "",
    difficulty: "MEDIUM"
  });

  // AI Generation State
  const [showAIModal, setShowAIModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [aiForm, setAiForm] = useState<{
    difficulty: string;
    numQuestions: number;
    typeMix: string[];
    materialId: string;
  }>({
    difficulty: "MEDIUM",
    numQuestions: 5,
    typeMix: ["Multiple Choice", "True/False", "Short Answer"],
    materialId: ""
  });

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

  useEffect(() => {
    fetchQuiz();
  }, [id]);

  const handlePublishToggle = async () => {
    if (!quiz) return;

    // Client-side validation for publish
    if (!quiz.isPublished) {
      if (quiz.questions.length === 0) {
        alert("Cannot publish a quiz with no questions.");
        return;
      }
      const missing = quiz.questions.find((q: any) => !q.correctAnswer || q.correctAnswer.trim() === "");
      if (missing) {
        alert("All questions must have a correct answer before publishing.");
        return;
      }
    }

    try {
      const res = await fetch(`/api/quizzes/${quiz.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !quiz.isPublished })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update publish status");
      setQuiz(data.quiz);
      fetchQuiz(); // Refresh to get relations if needed
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteQuiz = () => {
    setConfirmModal({
      isOpen: true,
      title: "Delete Quiz",
      message: "Are you sure you want to delete this quiz?",
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        try {
          const res = await fetch(`/api/quizzes/${quiz.id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Failed to delete quiz");
          router.push("/teacher/dashboard");
        } catch (err: any) {
          alert(err.message);
        }
      }
    });
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Pre-process options for MCQ
    let finalOptions = null;
    if (qForm.type === "MCQ") {
      finalOptions = qForm.options.filter(o => o.trim() !== "");
      if (finalOptions.length < 2) {
        alert("Multiple choice questions require at least 2 options.");
        return;
      }
    }

    const payload = {
      ...qForm,
      options: finalOptions
    };

    try {
      let res;
      if (editingQuestionId) {
        res = await fetch(`/api/quizzes/${quiz.id}/questions/${editingQuestionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch(`/api/quizzes/${quiz.id}/questions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save question");
      }

      setShowQuestionForm(false);
      setEditingQuestionId(null);
      resetQForm();
      fetchQuiz();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteQuestion = (qId: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Delete Question",
      message: "Delete this question?",
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        try {
          const res = await fetch(`/api/quizzes/${quiz.id}/questions/${qId}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Failed to delete question");
          fetchQuiz();
        } catch (err: any) {
          alert(err.message);
        }
      }
    });
  };

  const fetchMaterials = async () => {
    try {
      const res = await fetch("/api/materials");
      if (res.ok) {
        const data = await res.json();
        setMaterials(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to fetch materials", err);
    }
  };

  const handleOpenAIModal = () => {
    setAiForm({ ...aiForm, difficulty: quiz.difficulty });
    fetchMaterials();
    setShowAIModal(true);
  };

  const handleAIGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: quiz.subject,
          topic: quiz.topic,
          ...aiForm,
          typeMix: aiForm.typeMix.join(", "),
          materialId: aiForm.materialId || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate questions");
      setShowAIModal(false);
      fetchQuiz();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerateQuestion = (qId: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Regenerate Question",
      message: "Are you sure you want to AI-regenerate this question? The current content will be replaced.",
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setRegeneratingId(qId);
        try {
          const res = await fetch(`/api/quizzes/${quiz.id}/questions/${qId}/regenerate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ materialId: aiForm.materialId || undefined })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Failed to regenerate question");
          fetchQuiz();
        } catch (err: any) {
          alert(err.message);
        } finally {
          setRegeneratingId(null);
        }
      }
    });
  };

  const handleReorder = async (qId: string, currentOrder: number, direction: 'up' | 'down') => {
    const targetOrder = direction === 'up' ? currentOrder - 1 : currentOrder + 1;
    if (targetOrder < 0 || targetOrder >= quiz.questions.length) return;

    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/questions/${qId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: targetOrder })
      });
      if (!res.ok) throw new Error("Failed to reorder question");
      fetchQuiz();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const resetQForm = () => {
    setQForm({
      type: "MCQ",
      text: "",
      options: ["", "", "", ""],
      correctAnswer: "",
      explanation: "",
      difficulty: "MEDIUM"
    });
  };

  const startEditQuestion = (q: any) => {
    let parsedOptions = ["", "", "", ""];
    if (q.type === "MCQ" && q.options) {
      const opts = JSON.parse(q.options);
      parsedOptions = [...opts, "", "", "", ""].slice(0, 4); // Keep at least 4 inputs
    }
    setQForm({
      type: q.type,
      text: q.text,
      options: parsedOptions,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || "",
      difficulty: q.difficulty
    });
    setEditingQuestionId(q.id);
    setShowQuestionForm(true);
  };

  const handleOptionChange = (index: number, val: string) => {
    const newOptions = [...qForm.options];
    newOptions[index] = val;
    setQForm({ ...qForm, options: newOptions });
  };

  if (loading) return <div className="p-8 text-center">Loading quiz...</div>;
  if (error) return <div className="p-8 text-red-600">Error: {error}</div>;
  if (!quiz) return <div className="p-8 text-center">Quiz not found.</div>;

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link href="/teacher/dashboard" className="text-blue-600 hover:underline text-sm mb-2 inline-block">
            &larr; Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold">{quiz.title}</h1>
          <p className="text-gray-600">
            {quiz.subject} - {quiz.topic} | {quiz.difficulty}
            {quiz.timeLimitMinutes && ` | ${quiz.timeLimitMinutes} min`}
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={handlePublishToggle}
            className={`px-4 py-2 rounded font-medium text-white transition ${quiz.isPublished ? 'bg-yellow-500 hover:bg-yellow-600' : 'bg-green-600 hover:bg-green-700'
              }`}
          >
            {quiz.isPublished ? "Unpublish" : "Publish Quiz"}
          </button>
          <button
            onClick={handleDeleteQuiz}
            className="px-4 py-2 bg-red-100 text-red-700 rounded hover:bg-red-200 transition"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow border p-6 mb-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold">Questions ({quiz.questions?.length || 0})</h2>
          {!showQuestionForm && (
            <div className="space-x-3">
              <Link
                href={`/teacher/quizzes/${quiz.id}/print`}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition font-medium inline-block"
              >
                🖨️ Print Quiz
              </Link>
              <button
                onClick={handleOpenAIModal}
                className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 transition font-medium"
              >
                ✨ Generate with AI
              </button>
              <button
                onClick={() => { resetQForm(); setShowQuestionForm(true); }}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
              >
                Add Question
              </button>
            </div>
          )}
        </div>

        {/* AI Generation Modal */}
        {showAIModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full shadow-xl">
              <h3 className="text-xl font-bold mb-4 flex items-center">
                ✨ Generate Questions with AI
              </h3>
              <form onSubmit={handleAIGenerate}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Difficulty</label>
                    <select
                      value={aiForm.difficulty}
                      onChange={(e) => setAiForm({ ...aiForm, difficulty: e.target.value })}
                      className="w-full p-2 border rounded"
                    >
                      <option value="EASY">Easy</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HARD">Hard</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Number of Questions</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={aiForm.numQuestions}
                      onChange={(e) => setAiForm({ ...aiForm, numQuestions: parseInt(e.target.value) })}
                      className="w-full p-2 border rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Question Type Mix</label>
                    <div className="space-y-2">
                      {["Multiple Choice", "True/False", "Short Answer"].map((type) => (
                        <label key={type} className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={aiForm.typeMix.includes(type)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAiForm({ ...aiForm, typeMix: [...aiForm.typeMix, type] });
                              } else {
                                setAiForm({ ...aiForm, typeMix: aiForm.typeMix.filter(t => t !== type) });
                              }
                            }}
                            className="rounded border-gray-300 text-purple-600 focus:ring-purple-500 w-4 h-4"
                          />
                          <span className="text-sm">{type}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Source Material (Optional)</label>
                    <select
                      value={aiForm.materialId}
                      onChange={(e) => setAiForm({ ...aiForm, materialId: e.target.value })}
                      className="w-full p-2 border rounded"
                    >
                      <option value="">-- No Material (Use AI Knowledge) --</option>
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>{m.filename}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-6 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setShowAIModal(false)}
                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
                    disabled={isGenerating}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 flex items-center"
                  >
                    {isGenerating ? "Generating..." : "Generate"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Question Form */}
        {showQuestionForm && (
          <form onSubmit={handleQuestionSubmit} className="mb-8 p-4 bg-gray-50 border rounded">
            <h3 className="font-semibold mb-4">{editingQuestionId ? 'Edit Question' : 'New Question'}</h3>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium mb-1">Type</label>
                <select
                  value={qForm.type}
                  onChange={e => setQForm({ ...qForm, type: e.target.value, correctAnswer: "" })}
                  className="w-full p-2 border rounded bg-white"
                >
                  <option value="MCQ">Multiple Choice</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="SHORT_ANSWER">Short Answer</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Difficulty</label>
                <select
                  value={qForm.difficulty}
                  onChange={e => setQForm({ ...qForm, difficulty: e.target.value })}
                  className="w-full p-2 border rounded bg-white"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">Question Text *</label>
              <textarea
                required
                rows={3}
                value={qForm.text}
                onChange={e => setQForm({ ...qForm, text: e.target.value })}
                className="w-full p-2 border rounded"
              />
            </div>

            {qForm.type === "MCQ" && (
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">Options</label>
                <div className="space-y-2">
                  {qForm.options.map((opt, i) => (
                    <input
                      key={i}
                      type="text"
                      placeholder={`Option ${i + 1}`}
                      value={opt}
                      onChange={e => handleOptionChange(i, e.target.value)}
                      className="w-full p-2 border rounded"
                    />
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">Leave blanks empty to have fewer options.</p>
              </div>
            )}

            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">
                Correct Answer *
                {qForm.type === "SHORT_ANSWER" && " (Model Answer / Rubric)"}
              </label>

              {qForm.type === "TRUE_FALSE" ? (
                <select
                  required
                  value={qForm.correctAnswer}
                  onChange={e => setQForm({ ...qForm, correctAnswer: e.target.value })}
                  className="w-full p-2 border rounded bg-white"
                >
                  <option value="">Select...</option>
                  <option value="True">True</option>
                  <option value="False">False</option>
                </select>
              ) : qForm.type === "MCQ" ? (
                <select
                  required
                  value={qForm.correctAnswer}
                  onChange={e => setQForm({ ...qForm, correctAnswer: e.target.value })}
                  className="w-full p-2 border rounded bg-white"
                >
                  <option value="">Select correct option...</option>
                  {qForm.options.filter(o => o.trim() !== "").map((opt, i) => (
                    <option key={i} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : (
                <textarea
                  required
                  rows={2}
                  value={qForm.correctAnswer}
                  onChange={e => setQForm({ ...qForm, correctAnswer: e.target.value })}
                  className="w-full p-2 border rounded"
                />
              )}
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">Explanation (Optional)</label>
              <textarea
                rows={2}
                value={qForm.explanation}
                onChange={e => setQForm({ ...qForm, explanation: e.target.value })}
                className="w-full p-2 border rounded"
              />
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => { setShowQuestionForm(false); setEditingQuestionId(null); }}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Save Question
              </button>
            </div>
          </form>
        )}

        {/* Question List */}
        {!quiz.questions || quiz.questions.length === 0 ? (
          !showQuestionForm && <p className="text-gray-500 text-center py-8">No questions added yet.</p>
        ) : (
          <div className="space-y-4">
            {quiz.questions.map((q: any, index: number) => (
              <div key={q.id} className="border rounded p-4 flex gap-4">
                {/* Order Controls */}
                <div className="flex flex-col items-center justify-center space-y-1 bg-gray-50 p-2 rounded">
                  <button
                    disabled={index === 0}
                    onClick={() => handleReorder(q.id, q.order, 'up')}
                    className="text-gray-500 hover:text-blue-600 disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <span className="text-xs font-bold">{index + 1}</span>
                  <button
                    disabled={index === quiz.questions.length - 1}
                    onClick={() => handleReorder(q.id, q.order, 'down')}
                    className="text-gray-500 hover:text-blue-600 disabled:opacity-30"
                  >
                    ↓
                  </button>
                </div>

                {/* Content */}
                <div className="flex-grow">
                  <div className="flex justify-between mb-2">
                    <span className="text-xs font-semibold px-2 py-1 bg-gray-200 rounded text-gray-700">
                      {q.type.replace('_', ' ')}
                    </span>
                    <div className="space-x-2">
                      <button
                        onClick={() => handleRegenerateQuestion(q.id)}
                        disabled={regeneratingId === q.id}
                        className="text-sm text-purple-600 hover:underline disabled:opacity-50"
                      >
                        {regeneratingId === q.id ? "Regenerating..." : "✨ Regenerate"}
                      </button>
                      <button onClick={() => startEditQuestion(q)} className="text-sm text-blue-600 hover:underline">Edit</button>
                      <button onClick={() => handleDeleteQuestion(q.id)} className="text-sm text-red-600 hover:underline">Delete</button>
                    </div>
                  </div>
                  <p className="font-medium mb-2">{q.text}</p>

                  {q.type === "MCQ" && q.options && (
                    <ul className="list-disc pl-5 mb-2 text-sm text-gray-700">
                      {JSON.parse(q.options).map((opt: string, i: number) => (
                        <li key={i} className={opt === q.correctAnswer ? "font-bold text-green-700" : ""}>
                          {opt}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="text-sm bg-green-50 p-2 rounded text-green-800">
                    <strong>Correct Answer:</strong> {q.correctAnswer || <span className="text-red-500">MISSING</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
