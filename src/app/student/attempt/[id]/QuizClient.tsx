"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ConfirmModal } from "@/components/ConfirmModal";

export default function QuizClient({ attempt, quiz, questions, initialAnswers }: any) {
  const router = useRouter();
  
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    initialAnswers.forEach((a: any) => {
      initial[a.questionId] = a.studentAnswer;
    });
    return initial;
  });

  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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

  // Initialize timer
  useEffect(() => {
    if (quiz.timeLimitMinutes) {
      const startedAt = new Date(attempt.startedAt).getTime();
      const limitMs = quiz.timeLimitMinutes * 60 * 1000;
      const endsAt = startedAt + limitMs;
      
      const updateTimer = () => {
        const now = Date.now();
        const remaining = Math.max(0, Math.floor((endsAt - now) / 1000));
        setTimeLeft(remaining);
        
        if (remaining === 0) {
          handleSubmit(true); // auto-submit
        }
      };
      
      updateTimer();
      const interval = setInterval(updateTimer, 1000);
      return () => clearInterval(interval);
    }
  }, [quiz.timeLimitMinutes, attempt.startedAt]);

  const handleAnswerChange = (questionId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
    
    // Debounce autosave
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = setTimeout(() => {
      autosave(questionId, value);
    }, 1000);
  };

  const autosave = async (questionId: string, answer: string) => {
    try {
      await fetch(`/api/attempts/${attempt.id}/answers`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, answer })
      });
    } catch (err) {
      console.error("Autosave failed", err);
    }
  };

  const handleSubmit = (isAutoSubmit = false) => {
    if (!isAutoSubmit) {
      setConfirmModal({
        isOpen: true,
        title: "Submit Quiz",
        message: "Are you sure you want to submit your quiz? You cannot change your answers after submitting.",
        onConfirm: () => {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          executeSubmit();
        }
      });
      return;
    }
    
    executeSubmit();
  };

  const executeSubmit = async () => {
    setIsSubmitting(true);
    
    try {
      const res = await fetch(`/api/attempts/${attempt.id}/submit`, {
        method: "POST"
      });
      
      if (res.ok) {
        router.push("/student/dashboard");
        router.refresh();
      } else {
        alert("Failed to submit. Please try again.");
        setIsSubmitting(false);
      }
    } catch (err) {
      console.error(err);
      alert("Error submitting quiz.");
      setIsSubmitting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8">
      <div className="bg-white border rounded-lg shadow p-6 mb-6 flex flex-col md:flex-row justify-between items-center sticky top-4 z-10">
        <div>
          <h1 className="text-2xl font-bold">{quiz.title}</h1>
          <p className="text-gray-500 text-sm">{quiz.subject} - {quiz.topic}</p>
        </div>
        
        <div className="mt-4 md:mt-0 flex items-center gap-6">
          {timeLeft !== null && (
            <div className={`text-xl font-mono font-bold px-4 py-2 rounded ${timeLeft < 60 ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-800'}`}>
              Time: {formatTime(timeLeft)}
            </div>
          )}
          <button 
            onClick={() => handleSubmit(false)}
            disabled={isSubmitting}
            className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? "Submitting..." : "Submit Quiz"}
          </button>
        </div>
      </div>

      <div className="space-y-8">
        {questions.map((q: any, idx: number) => (
          <div key={q.id} className="bg-white border rounded-lg shadow p-6">
            <h3 className="font-semibold text-lg mb-4">
              <span className="text-gray-500 mr-2">{idx + 1}.</span>
              {q.text}
            </h3>
            
            <div className="ml-6">
              {q.type === "MCQ" && q.options && (() => {
                let opts = [];
                try {
                  opts = JSON.parse(q.options);
                } catch(e) {}
                
                return opts.map((opt: string, i: number) => (
                  <label key={i} className="flex items-center space-x-3 mb-2 p-2 hover:bg-gray-50 rounded cursor-pointer border border-transparent hover:border-gray-200">
                    <input 
                      type="radio" 
                      name={`q-${q.id}`} 
                      value={opt}
                      checked={answers[q.id] === opt}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                    />
                    <span>{opt}</span>
                  </label>
                ));
              })()}
              
              {q.type === "TRUE_FALSE" && (
                <div className="flex gap-6">
                  {["True", "False"].map(opt => (
                    <label key={opt} className="flex items-center space-x-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name={`q-${q.id}`} 
                        value={opt}
                        checked={answers[q.id] === opt}
                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              )}
              
              {q.type === "SHORT_ANSWER" && (
                <textarea 
                  className="w-full border rounded-lg p-3 min-h-[120px] focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Type your answer here..."
                  value={answers[q.id] || ""}
                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-8 flex justify-end">
        <button 
          onClick={() => handleSubmit(false)}
          disabled={isSubmitting}
          className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-lg font-semibold"
        >
          {isSubmitting ? "Submitting..." : "Submit Quiz"}
        </button>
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
