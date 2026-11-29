import { useCallback, useEffect, useMemo, useState } from "react";
import { saveRedisReaderPreferences } from "../lib/redis-api";
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_READER_SETTINGS,
  FONT_FAMILIES,
  LINE_HEIGHTS,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  PAGE_WIDTHS,
  THEMES,
  clampFontSize,
  savedChoice,
  savedPreference,
} from "./reader-constants";

const STORAGE_KEYS = {
  theme: "trang-sach-reader-theme",
  fontSize: "trang-sach-reader-font-size",
  lineHeight: "trang-sach-reader-line-height",
  pageWidth: "trang-sach-reader-page-width",
  fontFamily: "trang-sach-reader-font-family",
};

export function useReaderSettings(userId, ready = true) {
  const [theme, setTheme] = useState(() => savedChoice(STORAGE_KEYS.theme, THEMES, DEFAULT_READER_SETTINGS.theme));
  const [fontSize, setFontSize] = useState(() => {
    const value = Number(savedPreference(STORAGE_KEYS.fontSize, String(DEFAULT_FONT_SIZE)));
    return Number.isFinite(value) ? Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, value)) : DEFAULT_FONT_SIZE;
  });
  const [lineHeight, setLineHeight] = useState(() => savedChoice(STORAGE_KEYS.lineHeight, Object.keys(LINE_HEIGHTS), DEFAULT_READER_SETTINGS.lineHeight));
  const [pageWidth, setPageWidth] = useState(() => savedChoice(STORAGE_KEYS.pageWidth, Object.keys(PAGE_WIDTHS), DEFAULT_READER_SETTINGS.pageWidth));
  const [fontFamily, setFontFamily] = useState(() => savedChoice(STORAGE_KEYS.fontFamily, Object.keys(FONT_FAMILIES), DEFAULT_READER_SETTINGS.fontFamily));

  const applyRemotePreferences = useCallback((preferences) => {
    if (!preferences) return;
    if (THEMES.includes(preferences.theme)) setTheme(preferences.theme);
    if (Number.isFinite(preferences.fontSize)) setFontSize(clampFontSize(preferences.fontSize));
    if (Object.hasOwn(LINE_HEIGHTS, preferences.lineHeight)) setLineHeight(preferences.lineHeight);
    if (Object.hasOwn(PAGE_WIDTHS, preferences.pageWidth)) setPageWidth(preferences.pageWidth);
    if (Object.hasOwn(FONT_FAMILIES, preferences.fontFamily)) setFontFamily(preferences.fontFamily);
  }, []);

  const cycleTheme = useCallback(() => {
    setTheme((current) => THEMES[(THEMES.indexOf(current) + 1) % THEMES.length]);
  }, []);

  const resetSettings = useCallback(() => {
    setTheme(DEFAULT_READER_SETTINGS.theme);
    setFontSize(DEFAULT_READER_SETTINGS.fontSize);
    setLineHeight(DEFAULT_READER_SETTINGS.lineHeight);
    setPageWidth(DEFAULT_READER_SETTINGS.pageWidth);
    setFontFamily(DEFAULT_READER_SETTINGS.fontFamily);
  }, []);

  const increaseFont = useCallback(() => setFontSize((size) => Math.min(MAX_FONT_SIZE, size + 2)), []);
  const decreaseFont = useCallback(() => setFontSize((size) => Math.max(MIN_FONT_SIZE, size - 2)), []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
      window.localStorage.setItem(STORAGE_KEYS.fontSize, String(fontSize));
      window.localStorage.setItem(STORAGE_KEYS.lineHeight, lineHeight);
      window.localStorage.setItem(STORAGE_KEYS.pageWidth, pageWidth);
      window.localStorage.setItem(STORAGE_KEYS.fontFamily, fontFamily);
    } catch (cause) {
      console.warn("Không thể lưu tùy chỉnh trình đọc.", cause);
    }
  }, [fontFamily, fontSize, lineHeight, pageWidth, theme]);

  useEffect(() => {
    if (!userId || !ready) return undefined;
    const timer = window.setTimeout(() => {
      saveRedisReaderPreferences(userId, { theme, fontSize, lineHeight, pageWidth, fontFamily });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [fontFamily, fontSize, lineHeight, pageWidth, ready, theme, userId]);

  const values = useMemo(() => ({
    lineHeightValue: LINE_HEIGHTS[lineHeight] ?? LINE_HEIGHTS.normal,
    pageWidthValue: PAGE_WIDTHS[pageWidth] ?? PAGE_WIDTHS.medium,
    fontFamilyValue: FONT_FAMILIES[fontFamily] ?? FONT_FAMILIES.serif,
  }), [fontFamily, lineHeight, pageWidth]);

  return {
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
    ...values,
    applyRemotePreferences,
    cycleTheme,
    resetSettings,
    increaseFont,
    decreaseFont,
  };
}
