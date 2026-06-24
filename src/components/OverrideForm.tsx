"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface OverrideFormProps {
  answerId: string;
  initialScore: number | null;
  initialNote: string | null;
  maxScore: number;
}

export default function OverrideForm({ answerId, initialScore, initialNote, maxScore }: OverrideFormProps) {
  const [score, setScore] = useState<string>(initialScore !== null ? initialScore.toString() : "");
  const [note, setNote] = useState<string>(initialNote || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/answers/${answerId}/override`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherOverrideScore: parseFloat(score),
          teacherOverrideNote: note,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to save override");
      }

      router.refresh();
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 p-4 border border-blue-200 bg-blue-50 rounded">
      <h4 className="font-semibold text-blue-800 mb-2">Teacher Override</h4>
      {error && <div className="text-red-500 mb-2">{error}</div>}
      <div className="flex gap-4 items-start">
        <div>
          <label className="block text-sm font-medium mb-1">Score (0 to {maxScore})</label>
          <input
            type="number"
            step="0.1"
            min="0"
            max={maxScore}
            required
            value={score}
            onChange={(e) => setScore(e.target.value)}
            className="w-24 p-2 border rounded"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium mb-1">Note (optional)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason for override..."
            className="w-full p-2 border rounded"
          />
        </div>
        <div className="pt-6">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </form>
  );
}
