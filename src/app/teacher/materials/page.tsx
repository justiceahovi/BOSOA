"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

type MaterialPreview = {
  id: string;
  filename: string;
  fileType: string;
  uploadedAt: string;
  preview: string;
};

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<MaterialPreview[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMaterials();
  }, []);

  const fetchMaterials = async () => {
    try {
      const res = await fetch("/api/materials");
      if (res.ok) {
        const data = await res.json();
        setMaterials(data);
      }
    } catch (err) {
      console.error("Failed to fetch materials", err);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a file to upload.");
      return;
    }

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Upload failed");
      } else {
        setFile(null);
        const fileInput = document.getElementById("file-upload") as HTMLInputElement;
        if (fileInput) fileInput.value = "";
        fetchMaterials();
      }
    } catch (err: any) {
      setError("Upload failed: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold">Materials</h1>
        <Link href="/teacher/dashboard" className="text-blue-500 hover:underline">
          Back to Dashboard
        </Link>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border mb-8">
        <h2 className="text-xl font-semibold mb-4">Upload New Material</h2>
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select File (.pdf, .docx, .txt)
            </label>
            <input
              id="file-upload"
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-gray-500
                file:mr-4 file:py-2 file:px-4
                file:rounded-md file:border-0
                file:text-sm file:font-semibold
                file:bg-blue-50 file:text-blue-700
                hover:file:bg-blue-100"
            />
          </div>
          
          {error && <div className="text-red-500 text-sm mt-2">{error}</div>}
          
          <button
            type="submit"
            disabled={!file || uploading}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {uploading ? "Uploading & Extracting..." : "Upload"}
          </button>
        </form>
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-4">Uploaded Materials</h2>
        {materials.length === 0 ? (
          <p className="text-gray-500">No materials uploaded yet.</p>
        ) : (
          <div className="space-y-4">
            {materials.map((m) => (
              <div key={m.id} className="border p-4 rounded-lg bg-white shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-medium text-lg">{m.filename}</h3>
                  <span className="text-sm text-gray-500">
                    {new Date(m.uploadedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-xs inline-block bg-gray-100 px-2 py-1 rounded mb-2">
                  {m.fileType.toUpperCase()}
                </div>
                <p className="text-gray-600 text-sm line-clamp-3 italic">
                  &quot;{m.preview}&quot;
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
