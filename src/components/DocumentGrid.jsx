import { useMemo } from "react";
import { BookOpen, Search } from "lucide-react";
import { buildFolderIndex } from "../lib/folder-index";
import { DocumentCard } from "./DocumentCard";

export function DocumentGrid({
  documents,
  folders = [],
  folderIndex,
  loading,
  searching,
  layout = "grid",
  emptyTitle,
  emptyMessage,
  onOpen,
  onFavorite,
  onDownload,
  onDelete,
  onRead,
  onUpload,
  onLogin,
  onClearSearch,
}) {
  const computedIndex = useMemo(
    () => (folderIndex ? null : buildFolderIndex(folders, documents)),
    [documents, folderIndex, folders],
  );
  const index = folderIndex || computedIndex;

  if (loading) {
    return <div className="loading-grid" aria-label="Đang tải thư viện">{Array.from({ length: 8 }, (_, item) => <div className="skeleton-card" key={item} />)}</div>;
  }

  if (!documents.length) {
    const title = searching ? "Chưa tìm thấy tài liệu" : emptyTitle || "Góc đọc của bạn đang chờ";
    const message = searching
      ? "Thử từ khóa khác, hoặc xóa tìm kiếm để xem toàn bộ thư viện."
      : emptyMessage || "Thêm sách, PDF và tài liệu học tập để tạo nên thư viện riêng của bạn.";
    return (
      <section className="empty-state">
        <div className="empty-art">{searching ? <Search size={30} strokeWidth={1.4} /> : <BookOpen size={34} strokeWidth={1.3} />}<span>✦</span></div>
        <h3>{title}</h3>
        <p>{message}</p>
        {searching && onClearSearch && (
          <button className="button button-secondary" type="button" onClick={onClearSearch}>Xóa tìm kiếm</button>
        )}
        {!searching && (
          <button className="button button-primary" type="button" onClick={onLogin || onUpload}>
            {onLogin ? "Đăng nhập để bắt đầu" : emptyTitle ? "Thêm tài liệu vào đây" : "Thêm cuốn đầu tiên"}
          </button>
        )}
        <span className="supported-formats">PDF · EPUB · AZW3 · DOCX · HÌNH ẢNH</span>
      </section>
    );
  }

  return (
    <div className={`document-grid${layout === "list" ? " list-layout" : ""}`}>
      {documents.map((document) => (
        <DocumentCard
          key={document.id}
          document={document}
          folderName={index.nameOf(document.folderId)}
          onOpen={() => onOpen(document)}
          onFavorite={() => onFavorite(document.id)}
          onDownload={() => onDownload(document)}
          onDelete={() => onDelete(document.id)}
          onRead={() => onRead(document.id)}
        />
      ))}
    </div>
  );
}
