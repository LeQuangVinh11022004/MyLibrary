import { ChevronLeft, ChevronRight, Type } from "lucide-react";

export function ReaderDock({ status, percent, onPrevious, onNext, onOpenAppearance }) {
  return (
    <nav className="reader-bottom-dock" aria-label="Điều hướng trang">
      <button type="button" className="reader-dock-btn" onClick={onPrevious} aria-label="Trang trước" title="Trang trước (←)">
        <ChevronLeft size={18} />
        <span>Trước</span>
      </button>
      <span className="reader-dock-status" aria-live="polite">
        {status}
        {percent !== null && percent !== undefined && <small>{percent}%</small>}
      </span>
      <button type="button" className="reader-dock-btn" onClick={onNext} aria-label="Trang tiếp theo" title="Trang tiếp theo (→)">
        <span>Tiếp</span>
        <ChevronRight size={18} />
      </button>
      {onOpenAppearance && (
        <>
          <span className="reader-dock-sep" aria-hidden="true" />
          <button type="button" className="reader-dock-btn icon-only" onClick={onOpenAppearance} aria-label="Cài đặt đọc" title="Cài đặt đọc (A)">
            <Type size={16} />
          </button>
        </>
      )}
    </nav>
  );
}
