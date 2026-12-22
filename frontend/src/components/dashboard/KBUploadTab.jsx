import React, { useState } from "react";
import { FileText, Loader2, Trash2, UploadCloud } from "lucide-react";
import { deleteDocument, uploadDocument } from "../../api/client";

export default function KBUploadTab({ documents, onRefresh }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a .pdf, .txt, or .md file.");
      return;
    }
    setUploading(true);
    setError("");
    setMessage("");
    try {
      const doc = await uploadDocument(file, title);
      setMessage(`Uploaded "${doc.title}" (${doc.chunk_count} chunks embedded).`);
      setFile(null);
      setTitle("");
      e.target.reset();
      onRefresh?.();
    } catch (err) {
      setError(err?.response?.data?.detail || "Upload failed. Check backend logs and HF_API_TOKEN.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId) => {
    try {
      await deleteDocument(docId);
      onRefresh?.();
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not delete document.");
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleUpload}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <UploadCloud className="h-4 w-4 text-indigo-600" />
          Upload Company Knowledge Base Document
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Supported formats: PDF, TXT, Markdown. Files are automatically chunked, embedded via
          HuggingFace BGE-small, and stored in Supabase pgvector.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document title (optional)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
          />
          <input
            type="file"
            accept=".pdf,.txt,.md"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {uploading ? "Embedding..." : "Upload & Index"}
          </button>
        </div>

        {message && <p className="mt-3 text-xs font-medium text-emerald-700">{message}</p>}
        {error && <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>}
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Indexed Documents ({documents.length})
          </h3>
        </div>
        {documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No documents uploaded yet. Upload files from <code>sample_docs/</code> to test RAG.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{doc.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {doc.file_name} · {doc.chunk_count} chunks · {doc.file_type.toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(doc.id)}
                  title="Delete document"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
