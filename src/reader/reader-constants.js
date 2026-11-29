export const THEMES = ["light", "sepia", "dark"];

export const THEME_COLORS = {
  light: { background: "#fffefa", color: "#292d28", surface: "#f4f2ec" },
  sepia: { background: "#f5ebd7", color: "#45392d", surface: "#ebe1ce" },
  dark: { background: "#1f2520", color: "#ece8df", surface: "#171c18" },
};

export const THEME_OPTIONS = [
  { id: "light", label: "Sáng", bg: "#fffefa", ink: "#292d28" },
  { id: "sepia", label: "Giấy ấm", bg: "#f4e9d3", ink: "#45392d" },
  { id: "dark", label: "Ban đêm", bg: "#1f2520", ink: "#ece8df" },
];

export const MIN_FONT_SIZE = 14;
export const MAX_FONT_SIZE = 30;
export const DEFAULT_FONT_SIZE = 19;

export const LINE_HEIGHTS = { compact: 1.55, normal: 1.8, relaxed: 2.05 };
export const LINE_HEIGHT_OPTIONS = [
  { id: "compact", label: "Gọn" },
  { id: "normal", label: "Vừa" },
  { id: "relaxed", label: "Thoáng" },
];

export const PAGE_WIDTHS = { narrow: 620, medium: 760, wide: 920 };
export const PAGE_WIDTH_OPTIONS = [
  { id: "narrow", label: "Hẹp" },
  { id: "medium", label: "Vừa" },
  { id: "wide", label: "Rộng" },
];

export const FONT_FAMILIES = {
  serif: 'Literata, Georgia, "Times New Roman", serif',
  sans: '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
};
export const FONT_FAMILY_OPTIONS = [
  { id: "serif", label: "Có chân" },
  { id: "sans", label: "Không chân" },
];

export const DEFAULT_READER_SETTINGS = {
  theme: "light",
  fontSize: DEFAULT_FONT_SIZE,
  lineHeight: "normal",
  pageWidth: "medium",
  fontFamily: "serif",
};

export const TEXT_PREVIEW_BYTES = 150_000;

export function clampFontSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size)) return DEFAULT_FONT_SIZE;
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(size)));
}

export function getExtension(name = "") {
  return name.split(".").pop()?.toLowerCase() || "";
}

export function isNetworkFailure(error) {
  return !window.navigator.onLine || /failed to fetch|network|timeout|connection|offline/i.test(error?.message || "");
}

export function savedPreference(key, fallback) {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch (error) {
    console.warn("Không thể đọc tùy chỉnh trình đọc.", error);
    return fallback;
  }
}

export function savedChoice(key, options, fallback) {
  const value = savedPreference(key, fallback);
  return options.includes(value) ? value : fallback;
}
