import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { useState } from "react";

export function ReaderSearch({ open, onClose, onSearch, canNavigate = false }) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  if (!open) return null;

  async function run(direction) {
    const cleanQuery = query.trim();
    if (!cleanQuery) return;
    setBusy(true);
    setError("");
    try {
      const next = await onSearch(cleanQuery, { direction });
      setResult(typeof next === "string" ? { message: next } : next);
    } catch (cause) {
      setError(cause.message || "Không thể tìm trong tài liệu.");
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    run("first");
  }

  const hasMatches = canNavigate && (result?.total || 0) > 1;

  return (
    <aside className="reader-search-panel" aria-label="Tìm trong tài liệu">
      <header className="reader-annotations-header">
        <div><strong>Tìm trong tài liệu</strong><span>PDF · EPUB · AZW3 · văn bản</span></div>
        <button className="reader-annotation-icon" type="button" onClick={onClose} aria-label="Đóng tìm kiếm"><X size={18} /></button>
      </header>
      <form className="reader-find-form" onSubmit={submit}>
        <label className="reader-find-input">
          <Search size={16} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={120} placeholder="Nhập từ hoặc cụm từ…" aria-label="Từ khóa tìm kiếm" autoFocus />
        </label>
        {hasMatches && (
          <div className="reader-find-nav" role="group" aria-label="Điều hướng kết quả">
            <button className="reader-annotation-icon" type="button" onClick={() => run("prev")} disabled={busy} aria-label="Kết quả trước" title="Kết quả trước"><ChevronUp size={16} /></button>
            <span>{result.current}/{result.total}</span>
            <button className="reader-annotation-icon" type="button" onClick={() => run("next")} disabled={busy} aria-label="Kết quả tiếp theo" title="Kết quả tiếp theo"><ChevronDown size={16} /></button>
          </div>
        )}
        <button className="reader-control" type="submit" disabled={busy || !query.trim()}>{busy ? "Đang tìm…" : "Tìm"}</button>
      </form>
      {error && <p className="reader-annotation-error reader-find-message" role="alert">{error}</p>}
      {result?.message && <p className="reader-find-message" role="status">{result.message}</p>}
      <p className="reader-find-hint">Nhấn <kbd>Esc</kbd> để đóng bảng tìm kiếm.</p>
    </aside>
  );
}
