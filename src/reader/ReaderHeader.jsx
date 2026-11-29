import { ArrowLeft, BookmarkPlus, Languages, ListTree, MoreHorizontal, NotebookPen, Search, Type } from "lucide-react";

export function ReaderHeader({
  item,
  error,
  backLink,
  subtitle,
  progressDetails,
  hasToc,
  tocOpen,
  onToggleToc,
  translateMode,
  onToggleTranslate,
  canTranslate,
  searchOpen,
  onToggleSearch,
  canSearch,
  annotationsOpen,
  onToggleAnnotations,
  annotationsCount,
  appearanceOpen,
  onToggleAppearance,
  canAppearance,
  moreOpen,
  onToggleMore,
  canBookmark,
  onBookmark,
  bookmarkDisabled,
}) {
  return (
    <header className="reader-header">
      <div className="reader-header-left">
        <a className="reader-pill-btn" href={backLink} aria-label="Quay về thư viện" title="Quay về thư viện">
          <ArrowLeft size={17} />
          <span className="hide-sm">Thư viện</span>
        </a>
        {hasToc && (
          <button
            className={`reader-pill-btn${tocOpen ? " is-active" : ""}`}
            type="button"
            onClick={onToggleToc}
            aria-pressed={tocOpen}
            aria-label="Mục lục"
            title="Mục lục (phím M)"
          >
            <ListTree size={17} />
            <span className="hide-md">Mục lục</span>
          </button>
        )}
      </div>

      <div className="reader-book-heading">
        <strong title={item?.name}>{item?.name || (error ? "Không thể mở sách" : "Đang tải sách…")}</strong>
        <span>{subtitle}</span>
      </div>

      <div className="reader-header-actions">
        {canBookmark && (
          <button
            className="reader-icon-btn reader-header-extra"
            type="button"
            onClick={onBookmark}
            disabled={bookmarkDisabled}
            aria-label="Đánh dấu trang này"
            title="Đánh dấu trang (phím B)"
          >
            <BookmarkPlus size={17} />
          </button>
        )}
        {item && canTranslate && (
          <button
            className={`reader-icon-btn reader-header-extra${translateMode ? " is-active" : ""}`}
            type="button"
            onClick={onToggleTranslate}
            aria-pressed={translateMode}
            aria-label="Chế độ dịch Anh ⇄ Việt"
            title="Bật dịch rồi bôi đen chữ để dịch (phím D)"
          >
            <Languages size={16} />
          </button>
        )}
        {canSearch && (
          <button
            className={`reader-icon-btn${searchOpen ? " is-active" : ""}`}
            type="button"
            onClick={onToggleSearch}
            aria-label="Tìm trong tài liệu"
            title="Tìm trong tài liệu (Ctrl+F)"
          >
            <Search size={17} />
          </button>
        )}
        <button
          className={`reader-icon-btn${annotationsOpen ? " is-active" : ""}`}
          type="button"
          onClick={onToggleAnnotations}
          disabled={!item}
          aria-label="Dấu trang và ghi chú"
          title="Dấu trang & ghi chú (phím N)"
        >
          <NotebookPen size={17} />
          {annotationsCount > 0 && <em className="reader-badge">{annotationsCount}</em>}
        </button>
        {canAppearance && (
          <button
            className={`reader-icon-btn reader-header-extra${appearanceOpen ? " is-active" : ""}`}
            type="button"
            onClick={onToggleAppearance}
            aria-label="Cỡ chữ và màu nền"
            title="Cài đặt đọc (phím A)"
          >
            <Type size={17} />
          </button>
        )}
        <button
          className={`reader-icon-btn${moreOpen ? " is-active" : ""}`}
          type="button"
          onClick={onToggleMore}
          aria-label="Thêm tùy chọn"
          title="Thêm tùy chọn"
        >
          <MoreHorizontal size={18} />
        </button>
      </div>

      {item && progressDetails && (
        <div
          className={`reader-progress-line${progressDetails.percent === null ? " is-indeterminate" : ""}`}
          role="progressbar"
          aria-label="Tiến độ đọc"
          aria-valuemin={0}
          aria-valuemax={100}
          {...(progressDetails.percent === null ? {} : { "aria-valuenow": progressDetails.percent })}
          aria-valuetext={progressDetails.percent === null
            ? progressDetails.detail
            : `${progressDetails.detail}, ${progressDetails.percent}%`}
        >
          <span style={{ width: `${progressDetails.percent ?? 0}%` }} />
        </div>
      )}
    </header>
  );
}
