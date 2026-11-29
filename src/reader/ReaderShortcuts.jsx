import { Keyboard, X } from "lucide-react";

const SHORTCUTS = [
  { keys: ["←", "→", "J", "K"], label: "Trang hoặc chương trước / tiếp" },
  { keys: ["Space", "Shift+Space"], label: "Tiến / lùi trang" },
  { keys: ["Home", "End"], label: "Đầu / cuối tài liệu (PDF, AZW3)" },
  { keys: ["+", "-", "0"], label: "Cỡ chữ hoặc thu phóng" },
  { keys: ["T"], label: "Đổi giao diện Sáng · Giấy ấm · Ban đêm" },
  { keys: ["A"], label: "Mở cài đặt đọc" },
  { keys: ["M"], label: "Hiện / ẩn mục lục" },
  { keys: ["B"], label: "Thêm dấu trang tại vị trí hiện tại" },
  { keys: ["N"], label: "Mở / đóng dấu trang & ghi chú" },
  { keys: ["/", "Ctrl+F"], label: "Tìm trong tài liệu" },
  { keys: ["D"], label: "Bật / tắt dịch (bôi đen để dịch Anh ⇄ Việt)" },
  { keys: ["Z"], label: "Chế độ tập trung" },
  { keys: ["F"], label: "Bật / tắt toàn màn hình" },
  { keys: ["?", "Esc"], label: "Mở trợ giúp / đóng bảng" },
];

function Key({ value }) {
  const parts = value.split("+");
  return (
    <span className="reader-shortcut-key">
      {parts.map((part, index) => (
        <span key={`${part}-${index}`}>
          {index > 0 && <span className="reader-shortcut-plus">+</span>}
          <kbd>{part}</kbd>
        </span>
      ))}
    </span>
  );
}

export function ReaderShortcuts({ onClose }) {
  return (
    <aside className="reader-shortcuts-panel" aria-label="Phím tắt bàn phím">
      <header className="reader-annotations-header">
        <div><strong><Keyboard size={15} /> Phím tắt bàn phím</strong><span>Thao tác nhanh khi đọc</span></div>
        <button className="reader-annotation-icon" type="button" onClick={onClose} aria-label="Đóng bảng phím tắt"><X size={18} /></button>
      </header>
      <dl className="reader-shortcuts-list">
        {SHORTCUTS.map((shortcut) => (
          <div key={shortcut.label}>
            <dt>{shortcut.keys.map((key) => <Key key={key} value={key} />)}</dt>
            <dd>{shortcut.label}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
