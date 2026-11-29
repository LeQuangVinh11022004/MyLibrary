import { Minus, Plus, RotateCcw, Type } from "lucide-react";
import {
  FONT_FAMILY_OPTIONS,
  FONT_FAMILIES,
  LINE_HEIGHT_OPTIONS,
  PAGE_WIDTH_OPTIONS,
  THEME_OPTIONS,
} from "./reader-constants";

function SegmentedControl({ label, value, options, onChange }) {
  return (
    <div className="reader-popover-section">
      <span className="reader-popover-label">{label}</span>
      <div className="reader-segmented" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={value === option.id ? "is-selected" : ""}
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReaderAppearance({
  theme,
  setTheme,
  fontSize,
  setFontSize,
  lineHeight,
  setLineHeight,
  pageWidth,
  setPageWidth,
  fontFamily,
  setFontFamily,
  increaseFont,
  decreaseFont,
  resetSettings,
}) {
  return (
    <aside className="reader-popover reader-appearance-popover" aria-label="Cài đặt đọc">
      <div className="reader-popover-heading">
        <span><Type size={15} /> Cài đặt đọc</span>
        <button className="reader-reset-btn" type="button" onClick={resetSettings} title="Khôi phục mặc định">
          <RotateCcw size={13} /> Mặc định
        </button>
      </div>

      <div className="reader-popover-section">
        <span className="reader-popover-label">Màu giấy đọc</span>
        <div className="reader-theme-grid">
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`reader-theme-option${theme === option.id ? " is-selected" : ""}`}
              aria-pressed={theme === option.id}
              onClick={() => setTheme(option.id)}
            >
              <span className="reader-theme-swatch" style={{ background: option.bg, color: option.ink }}>Aa</span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="reader-popover-section">
        <div className="reader-popover-row">
          <span className="reader-popover-label">Cỡ chữ</span>
          <span className="reader-font-value">{fontSize}px</span>
        </div>
        <div className="reader-font-stepper">
          <button type="button" onClick={decreaseFont} disabled={fontSize <= 14} aria-label="Giảm cỡ chữ"><Minus size={15} /> Nhỏ hơn</button>
          <button type="button" onClick={() => setFontSize(19)} disabled={fontSize === 19} aria-label="Cỡ chữ mặc định">Mặc định</button>
          <button type="button" onClick={increaseFont} disabled={fontSize >= 30} aria-label="Tăng cỡ chữ"><Plus size={15} /> Lớn hơn</button>
        </div>
      </div>

      <SegmentedControl label="Khoảng cách dòng" value={lineHeight} options={LINE_HEIGHT_OPTIONS} onChange={setLineHeight} />
      <SegmentedControl label="Độ rộng trang" value={pageWidth} options={PAGE_WIDTH_OPTIONS} onChange={setPageWidth} />
      <SegmentedControl label="Kiểu chữ" value={fontFamily} options={FONT_FAMILY_OPTIONS} onChange={setFontFamily} />

      <div className="reader-font-preview" style={{
        fontFamily: FONT_FAMILIES[fontFamily],
        lineHeight: lineHeight === "compact" ? 1.45 : lineHeight === "relaxed" ? 1.9 : 1.65,
        fontSize: `${Math.max(13, Math.min(20, fontSize - 2))}px`,
      }}>
        Đọc một trang, giữ một điều.
      </div>
    </aside>
  );
}
