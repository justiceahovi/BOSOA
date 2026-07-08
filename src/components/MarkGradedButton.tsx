"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MarkGradedButton({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleMarkGraded = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/attempts/${attemptId}/grade`, {
        method: "POST"
      });
      if (!res.ok) {
        throw new Error("Failed to mark as graded");
      }
      router.refresh();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleMarkGraded}
      disabled={loading}
      className="px-4 py-2 bg-green-600 text-white rounded font-medium hover:bg-green-700 disabled:opacity-50 transition"
    >
      {loading ? "Marking..." : "Mark as Fully Graded"}
    </button>
  );
}
