import {
  BookmarkPlus,
  Check,
  CloudDownload,
  Download,
  Eye,
  Fingerprint,
  Keyboard,
  Languages,
  Maximize,
  Minimize,
  Type,
} from "lucide-react";

export function ReaderMoreMenu({
  isPdf,
  isBook,
  isImage,
  item,
  readerReady,
  blob,
  translateMode,
  onToggleTranslate,
  onToggleAppearance,
  canAppearance,
  onBookmark,
  onToggleRead,
  onToggleZen,
  fullscreen,
  onToggleFullscreen,
  offlineAvailable,
  offlineBusy,
  onToggleOffline,
  onDownload,
  hashRegistryConfigured,
  blockchainBusy,
  onAnchorHash,
  onOpenShortcuts,
}) {
  return (
    <aside className="reader-popover reader-more-menu" aria-label="Thêm tùy chọn">
      {(isPdf || isBook) && (
        <button type="button" className="reader-menu-item" disabled={!readerReady} onClick={onBookmark}>
          <BookmarkPlus size={16} />
          <span>Đánh dấu trang này</span>
          <kbd>B</kbd>
        </button>
      )}
      {item && !isImage && (
        <button type="button" className={`reader-menu-item${translateMode ? " is-active" : ""}`} onClick={onToggleTranslate}>
          <Languages size={16} />
          <span>{translateMode ? "Tắt chế độ dịch" : "Bật chế độ dịch"}</span>
          <kbd>D</kbd>
        </button>
      )}
      {canAppearance && (
        <button type="button" className="reader-menu-item" onClick={onToggleAppearance}>
          <Type size={16} />
          <span>Cài đặt đọc</span>
          <kbd>A</kbd>
        </button>
      )}
      <button type="button" className="reader-menu-item" disabled={!item} onClick={onToggleRead}>
        <Check size={16} />
        <span>{item?.status === "read" ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc"}</span>
      </button>
      <button type="button" className="reader-menu-item" disabled={!item} onClick={onToggleZen}>
        <Eye size={16} />
        <span>Chế độ tập trung</span>
        <kbd>Z</kbd>
      </button>
      <button type="button" className="reader-menu-item" onClick={onToggleFullscreen}>
        {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
        <span>{fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}</span>
        <kbd>F</kbd>
      </button>
      <div className="reader-menu-divider" />
      <button type="button" className="reader-menu-item" disabled={!blob || offlineBusy} onClick={onToggleOffline}>
        <CloudDownload size={16} />
        <span>{offlineAvailable ? "Xóa bản lưu offline" : "Lưu để đọc offline"}</span>
      </button>
      <button type="button" className="reader-menu-item" disabled={!blob} onClick={onDownload}>
        <Download size={16} />
        <span>Tải tệp xuống</span>
      </button>
      {hashRegistryConfigured && (
        <button type="button" className="reader-menu-item" disabled={!blob || blockchainBusy} onClick={onAnchorHash}>
          <Fingerprint size={16} />
          <span>Neo hash file (Sepolia)</span>
        </button>
      )}
      <div className="reader-menu-divider" />
      <button type="button" className="reader-menu-item" onClick={onOpenShortcuts}>
        <Keyboard size={16} />
        <span>Phím tắt bàn phím</span>
        <kbd>?</kbd>
      </button>
    </aside>
  );
}
