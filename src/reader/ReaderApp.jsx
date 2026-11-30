import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EyeOff, Languages, LoaderCircle } from "lucide-react";
import { supabase } from "../lib/supabase";
import { formatFileSize } from "../lib/library-utils";
import { anchorOrVerifyFileHash, isHashRegistryConfigured } from "../lib/blockchain";
import { invalidateCachedLibrarySnapshot } from "../lib/redis-api";
import { ReaderAnnotations } from "./ReaderAnnotations";
import { ReaderAppearance } from "./ReaderAppearance";
import { ReaderDock } from "./ReaderDock";
import { ReaderHeader } from "./ReaderHeader";
import { ReaderMoreMenu } from "./ReaderMoreMenu";
import { ReaderSearch } from "./ReaderSearch";
import { ReaderShortcuts } from "./ReaderShortcuts";
import { ReaderTocSidebar } from "./ReaderTocSidebar";
import { TranslatePopover } from "./TranslatePopover";
import { DEFAULT_FONT_SIZE } from "./reader-constants";
import { useReaderDocument } from "./useReaderDocument";
import { useReaderSettings } from "./useReaderSettings";
import { useReaderShortcuts } from "./useReaderShortcuts";
import "./reader.css";
import "./reader-v2.css";

const EpubReader = lazy(() => import("./EpubReader").then(({ EpubReader: Reader }) => ({ default: Reader })));
const PdfReader = lazy(() => import("./PdfReader").then(({ PdfReader: Reader }) => ({ default: Reader })));
const Azw3Reader = lazy(() => import("./Azw3Reader").then(({ Azw3Reader: Reader }) => ({ default: Reader })));

export default function ReaderApp() {
  const [toast, setToast] = useState("");
  const [blockchainTx, setBlockchainTx] = useState("");
  const [blockchainBusy, setBlockchainBusy] = useState(false);
  const [isOnline, setIsOnline] = useState(() => window.navigator.onLine);
  const [readerReady, setReaderReady] = useState(false);
  const [location, setLocation] = useState("Đang mở sách…");
  const [chapterIndex, setChapterIndex] = useState(0);
  const [chapterCount, setChapterCount] = useState(1);
  const [tocOpen, setTocOpen] = useState(() => {
    if (window.innerWidth < 900) return false;
    let stored = null;
    try {
      stored = window.localStorage.getItem("trang-sach-reader-toc-open");
    } catch {
      stored = null;
    }
    return (stored ?? (window.innerWidth >= 1100 ? "1" : "0")) === "1";
  });
  const [tocItems, setTocItems] = useState([]);
  const [pdfToc, setPdfToc] = useState([]);
  const [currentHref, setCurrentHref] = useState("");
  const [translateMode, setTranslateMode] = useState(false);
  const [selection, setSelection] = useState(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [annotationsOpen, setAnnotationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [fullscreen, setFullscreen] = useState(() => Boolean(window.document.fullscreenElement));

  const epubRef = useRef(null);
  const pdfRef = useRef(null);
  const azw3Ref = useRef(null);
  const textReaderRef = useRef(null);
  const toastTimer = useRef(0);
  const translateModeRef = useRef(false);
  const textProgressFrameRef = useRef(0);
  const textProgressTargetRef = useRef(null);
  const textProgressPercentRef = useRef(0);
  const textRestoredDocumentRef = useRef(null);
  const textSearchRef = useRef({ query: "", matches: [], index: 0 });

  const notify = useCallback((message) => {
    if (!message) return;
    setToast(message);
    setBlockchainTx("");
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3600);
  }, []);

  useEffect(() => {
    function updateNetworkState() {
      setIsOnline(window.navigator.onLine);
    }
    window.addEventListener("online", updateNetworkState);
    window.addEventListener("offline", updateNetworkState);
    return () => {
      window.removeEventListener("online", updateNetworkState);
      window.removeEventListener("offline", updateNetworkState);
    };
  }, []);

  const doc = useReaderDocument({ notify, isOnline });
  const settings = useReaderSettings(doc.user?.id, doc.progressReady);

  const {
    item, setItem, blob, user, error, loading, progressReady, readingProgress,
    annotations, setAnnotations, annotationsAvailable, readerWarning,
    offlineAvailable, offlineCopyActive, offlineBusy, textContent,
    extension, isPdf, isEpub, isAzw3, isBook, isImage, isText,
    handleProgress, flushProgress, toggleOfflineCopy, remotePreferences,
    setError: setDocError, setLoading: setDocLoading,
  } = doc;

  const {
    theme, setTheme, fontSize, setFontSize, lineHeight, setLineHeight,
    pageWidth, setPageWidth, fontFamily, setFontFamily,
    lineHeightValue, pageWidthValue, fontFamilyValue,
    applyRemotePreferences, cycleTheme, resetSettings, increaseFont, decreaseFont,
  } = settings;

  useEffect(() => {
    if (remotePreferences) applyRemotePreferences(remotePreferences);
  }, [applyRemotePreferences, remotePreferences]);

  useEffect(() => {
    setReaderReady(false);
    setChapterIndex(0);
    setChapterCount(1);
    setTocItems([]);
    setPdfToc([]);
    setCurrentHref("");
    setLocation("Đang mở sách…");
    textRestoredDocumentRef.current = null;
    textSearchRef.current = { query: "", matches: [], index: 0 };
  }, [item?.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem("trang-sach-reader-toc-open", tocOpen ? "1" : "0");
    } catch {
      // Ignore storage failures; the sidebar still works for this session.
    }
  }, [tocOpen]);

  useEffect(() => {
    function onFullscreenChange() {
      setFullscreen(Boolean(window.document.fullscreenElement));
    }
    window.document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => window.document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    const onPageHide = () => { flushProgress(); };
    const onVisibilityChange = () => {
      if (window.document.visibilityState === "hidden") flushProgress();
    };
    window.addEventListener("pagehide", onPageHide);
    window.document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [flushProgress]);

  const objectUrl = useMemo(() => (blob && isImage ? URL.createObjectURL(blob) : ""), [blob, isImage]);

  useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const handleReady = useCallback((cause) => {
    if (cause) {
      console.error("Không thể khởi chạy trình đọc.", cause);
      setDocError(cause.message || "Không thể mở nội dung sách.");
      setDocLoading(false);
      return;
    }
    setReaderReady(true);
    setDocLoading(false);
  }, [setDocError, setDocLoading]);

  const handleLocation = useCallback((nextLocation) => setLocation(nextLocation), []);

  const handleChapter = useCallback((count, initialIndex) => {
    setChapterCount(count);
    setChapterIndex(Math.min(count - 1, Math.max(0, initialIndex)));
  }, []);

  const computedToc = useMemo(() => {
    if (isEpub) return tocItems;
    if (isPdf) return pdfToc;
    if (isAzw3 && chapterCount > 1) {
      return Array.from({ length: chapterCount }, (_, index) => ({
        id: `chapter-${index}`,
        label: `Chương ${index + 1}`,
        chapterIndex: index,
        depth: 0,
      }));
    }
    return [];
  }, [chapterCount, isAzw3, isEpub, isPdf, pdfToc, tocItems]);

  const currentPdfPage = readingProgress?.format === "pdf" ? readingProgress.pageNumber : 1;
  const activeTocId = useMemo(() => {
    if (!computedToc.length) return null;
    if (isAzw3) return `chapter-${chapterIndex}`;
    if (isPdf) {
      let active = null;
      for (const entry of computedToc) {
        if (entry.pageNumber <= currentPdfPage && (!active || entry.pageNumber >= active.pageNumber)) active = entry;
      }
      return active?.id ?? null;
    }
    if (isEpub && currentHref) {
      const base = currentHref.split("#")[0];
      const match = computedToc.find((entry) => {
        const entryBase = (entry.href || "").split("#")[0];
        return entryBase && (entryBase === base || base.endsWith(entryBase) || entryBase.endsWith(base));
      });
      return match?.id ?? null;
    }
    return null;
  }, [chapterIndex, computedToc, currentHref, currentPdfPage, isAzw3, isEpub, isPdf]);

  const progressDetails = useMemo(() => {
    if (isPdf) {
      const page = readingProgress?.format === "pdf" ? readingProgress.pageNumber : 0;
      const total = readingProgress?.format === "pdf" ? readingProgress.totalPages : 0;
      if (!Number.isFinite(total) || total < 1) return { percent: null, detail: "Đang tính tiến độ PDF…" };
      const percent = Math.min(100, Math.max(0, Math.round((page / total) * 100)));
      return { percent, detail: `Trang ${page} / ${total}` };
    }
    if (isEpub) {
      if (readingProgress?.format !== "epub" || !Number.isFinite(readingProgress.percentage)) {
        return { percent: null, detail: "Đang xác định vị trí trong sách…" };
      }
      const percent = Math.min(100, Math.max(0, Math.round(readingProgress.percentage * 100)));
      return {
        percent,
        detail: readingProgress.pageNumber ? `Vị trí trong sách · trang ${readingProgress.pageNumber}` : "Vị trí trong sách",
      };
    }
    if (isAzw3) {
      const total = readingProgress?.format === "azw3" ? readingProgress.totalChapters : chapterCount;
      const current = readingProgress?.format === "azw3" ? readingProgress.chapterIndex + 1 : chapterIndex + 1;
      if (!Number.isFinite(total) || total < 1) return { percent: null, detail: "Đang tính số chương…" };
      const percent = Math.min(100, Math.max(0, Math.round((current / total) * 100)));
      return { percent, detail: `Chương ${current} / ${total}` };
    }
    if (isText) {
      if (readingProgress?.format !== "text" || !Number.isFinite(readingProgress.percentage)) {
        return { percent: 0, detail: "Văn bản · bắt đầu" };
      }
      const percent = Math.min(100, Math.max(0, Math.round(readingProgress.percentage * 100)));
      return { percent, detail: "Vị trí trong văn bản" };
    }
    return null;
  }, [chapterCount, chapterIndex, isAzw3, isEpub, isPdf, isText, readingProgress]);

  const headerSubtitle = useMemo(() => {
    if (!item) return "Không gian đọc riêng tư";
    const parts = [extension.toUpperCase()];
    if (progressDetails?.percent !== null && progressDetails?.percent !== undefined) {
      parts.push(`${progressDetails.percent}%`);
    } else if (item.size_bytes) {
      parts.push(formatFileSize(Number(item.size_bytes)));
    }
    if (offlineCopyActive) parts.push("Offline");
    return parts.join(" · ");
  }, [extension, item, offlineCopyActive, progressDetails]);

  const previousPage = useCallback(() => {
    if (isPdf) pdfRef.current?.previous();
    else if (isAzw3) azw3Ref.current?.previous();
    else if (isEpub) epubRef.current?.previous()?.catch((cause) => notify(cause.message));
  }, [isAzw3, isEpub, isPdf, notify]);

  const nextPage = useCallback(() => {
    if (isPdf) pdfRef.current?.next();
    else if (isAzw3) azw3Ref.current?.next();
    else if (isEpub) epubRef.current?.next()?.catch((cause) => notify(cause.message));
  }, [isAzw3, isEpub, isPdf, notify]);

  const toggleFullscreen = useCallback(() => {
    if (!window.document.fullscreenElement) {
      window.document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      window.document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    translateModeRef.current = translateMode;
    if (!translateMode) setSelection(null);
  }, [translateMode]);

  const toggleTranslate = useCallback(() => {
    setTranslateMode((current) => {
      const next = !current;
      if (next) window.getSelection()?.removeAllRanges();
      return next;
    });
  }, []);

  const handleSelectedText = useCallback((rawText, rect) => {
    if (!translateModeRef.current || !rect) return;
    const text = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!text || text.length > 2000 || !/\p{L}/u.test(text)) return;
    setSelection({
      text,
      rect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width, height: rect.height },
    });
  }, []);

  useEffect(() => {
    if (!translateMode) return undefined;
    function onPointerUp(event) {
      if (event.target?.closest?.(".translate-popover")) return;
      window.setTimeout(() => {
        const current = window.getSelection();
        if (!current || current.isCollapsed || !current.rangeCount) return;
        const range = current.getRangeAt(0);
        const container = range.commonAncestorContainer;
        const host = container.nodeType === 1 ? container : container.parentElement;
        if (!host?.closest?.(".text-reader, .pdf-page-card, .epub-canvas, .azw3-chapter-stage")) return;
        handleSelectedText(current.toString(), range.getBoundingClientRect());
      }, 10);
    }
    document.addEventListener("mouseup", onPointerUp);
    document.addEventListener("touchend", onPointerUp);
    return () => {
      document.removeEventListener("mouseup", onPointerUp);
      document.removeEventListener("touchend", onPointerUp);
    };
  }, [handleSelectedText, translateMode]);

  useEffect(() => {
    if (translateMode) notify(isImage ? "Ảnh không có chữ để dịch." : "Đã bật dịch: bôi đen đoạn văn để xem bản dịch Anh ⇄ Việt.");
  }, [isImage, notify, translateMode]);

  const toggleToc = useCallback(() => {
    setTocOpen((open) => !open);
    setAnnotationsOpen(false);
    setSearchOpen(false);
    setShortcutsOpen(false);
    setAppearanceOpen(false);
    setMoreOpen(false);
  }, []);

  const toggleSearch = useCallback(() => {
    setSearchOpen((open) => !open);
    setAnnotationsOpen(false);
    setShortcutsOpen(false);
    setAppearanceOpen(false);
    setMoreOpen(false);
    setTocOpen(false);
  }, []);

  const openSearch = useCallback(() => {
    setSearchOpen(true);
    setAnnotationsOpen(false);
    setShortcutsOpen(false);
    setAppearanceOpen(false);
    setMoreOpen(false);
    setTocOpen(false);
  }, []);

  const toggleAnnotations = useCallback(() => {
    setAnnotationsOpen((open) => !open);
    setSearchOpen(false);
    setShortcutsOpen(false);
    setAppearanceOpen(false);
    setMoreOpen(false);
    setTocOpen(false);
  }, []);

  const toggleAppearance = useCallback(() => {
    setAppearanceOpen((open) => !open);
    setAnnotationsOpen(false);
    setSearchOpen(false);
    setShortcutsOpen(false);
    setMoreOpen(false);
    setTocOpen(false);
  }, []);

  const toggleMore = useCallback(() => {
    setMoreOpen((open) => !open);
    setAnnotationsOpen(false);
    setSearchOpen(false);
    setShortcutsOpen(false);
    setAppearanceOpen(false);
    setTocOpen(false);
  }, []);

  const toggleShortcuts = useCallback(() => {
    setShortcutsOpen((open) => !open);
    setAnnotationsOpen(false);
    setSearchOpen(false);
    setAppearanceOpen(false);
    setMoreOpen(false);
    setTocOpen(false);
  }, []);

  const closeAllPanels = useCallback(() => {
    setAnnotationsOpen(false);
    setSearchOpen(false);
    setShortcutsOpen(false);
    setAppearanceOpen(false);
    setMoreOpen(false);
    setTocOpen(false);
  }, []);

  function selectTocEntry(entry) {
    if (isEpub) epubRef.current?.goTo({ href: entry.href })?.catch?.((cause) => notify(`Không mở được mục: ${cause.message}`));
    else if (isAzw3) azw3Ref.current?.goTo({ chapterIndex: entry.chapterIndex });
    else if (isPdf) pdfRef.current?.goTo({ pageNumber: entry.pageNumber });
    if (window.innerWidth < 900) setTocOpen(false);
  }

  useEffect(() => {
    if (!isText || !progressReady || !item?.id || !textContent
        || textRestoredDocumentRef.current === item.id || !textReaderRef.current) return;
    const reader = textReaderRef.current;
    const percentage = readingProgress?.format === "text"
      ? Math.min(1, Math.max(0, readingProgress.percentage || 0))
      : 0;
    reader.scrollTop = percentage * Math.max(0, reader.scrollHeight - reader.clientHeight);
    textProgressPercentRef.current = percentage;
    textRestoredDocumentRef.current = item.id;
  }, [isText, item?.id, progressReady, readingProgress, textContent]);

  const handleTextScroll = useCallback((event) => {
    textProgressTargetRef.current = event.currentTarget;
    if (textProgressFrameRef.current) return;
    textProgressFrameRef.current = window.requestAnimationFrame(() => {
      textProgressFrameRef.current = 0;
      const reader = textProgressTargetRef.current;
      if (!reader) return;
      const maxScroll = reader.scrollHeight - reader.clientHeight;
      const percentage = maxScroll > 0 ? reader.scrollTop / maxScroll : 0;
      if (Math.abs(percentage - textProgressPercentRef.current) < 0.01) return;
      textProgressPercentRef.current = percentage;
      handleProgress({ format: "text", percentage });
    });
  }, [handleProgress]);

  useEffect(() => () => {
    if (textProgressFrameRef.current) window.cancelAnimationFrame(textProgressFrameRef.current);
  }, []);

  function currentLocation() {
    if (readingProgress) return readingProgress;
    if (isPdf) return { format: "pdf", pageNumber: 1, totalPages: 1, zoom: 1 };
    if (isEpub) return { format: "epub", cfi: "", percentage: 0 };
    if (isAzw3) return { format: "azw3", chapterIndex, totalChapters: chapterCount };
    return { format: "text", offset: 0 };
  }

  async function toggleRead() {
    if (!item || !user) return;
    const status = item.status === "read" ? "unread" : "read";
    const { error: updateError } = await supabase.from("library_documents")
      .update({ status }).eq("id", item.id);
    if (updateError) {
      notify(`Không thể cập nhật trạng thái: ${updateError.message}`);
      return;
    }
    setItem((current) => ({ ...current, status }));
    invalidateCachedLibrarySnapshot(user.id);
    notify(status === "read" ? "Đã đánh dấu đã đọc." : "Đã chuyển về chưa đọc.");
  }

  async function createAnnotation(kind, body = "") {
    if (!item || !user) throw new Error("Cần đăng nhập để lưu dấu trang và ghi chú.");
    if (!annotationsAvailable) {
      throw new Error("Cần chạy migration supabase/migrations/20261027000000_reader_features.sql trong Supabase SQL Editor trước khi dùng dấu trang và ghi chú.");
    }
    const { data, error: insertError } = await supabase.from("reader_annotations")
      .insert({
        owner_id: user.id,
        document_id: item.id,
        kind,
        body,
        location: currentLocation(),
      })
      .select("*").single();
    if (insertError) throw insertError;
    setAnnotations((current) => [{
      id: data.id,
      kind: data.kind,
      body: data.body,
      location: data.location,
      createdAt: data.created_at,
    }, ...current]);
    notify(kind === "bookmark" ? "Đã thêm dấu trang." : "Đã lưu ghi chú.");
  }

  async function deleteAnnotation(id) {
    if (!annotationsAvailable) {
      notify("Cần chạy migration Supabase để quản lý dấu trang và ghi chú.");
      return;
    }
    const { error: deleteError } = await supabase.from("reader_annotations").delete().eq("id", id);
    if (deleteError) {
      console.error("Không thể xóa dấu trang hoặc ghi chú.", deleteError);
      notify(`Không thể xóa: ${deleteError.message}`);
      return;
    }
    setAnnotations((current) => current.filter((annotation) => annotation.id !== id));
  }

  function jumpTo(locationToRestore) {
    if (!locationToRestore) return;
    handleProgress(locationToRestore);
    if (locationToRestore.format === "pdf") {
      pdfRef.current?.goTo(locationToRestore);
    } else if (locationToRestore.format === "epub") {
      epubRef.current?.goTo(locationToRestore)?.catch((cause) => notify(`Không thể mở vị trí EPUB: ${cause.message}`));
    } else if (locationToRestore.format === "azw3") {
      azw3Ref.current?.goTo(locationToRestore);
    }
  }

  function selectTextRange(start, end) {
    const node = textReaderRef.current?.firstChild;
    if (!node || node.nodeType !== 3) return;
    const range = window.document.createRange();
    range.setStart(node, Math.min(start, node.length));
    range.setEnd(node, Math.min(end, node.length));
    const activeSelection = window.getSelection();
    activeSelection?.removeAllRanges();
    activeSelection?.addRange(range);
    range.startContainer.parentElement?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  async function searchDocument(query, options = {}) {
    if (isPdf) return pdfRef.current?.search(query, options);
    if (isEpub) return epubRef.current?.search(query, options);
    if (isAzw3) return azw3Ref.current?.search(query, options);
    if (!isText) throw new Error("Định dạng này chưa hỗ trợ tìm trong nội dung.");
    const haystack = textContent.toLocaleLowerCase("vi");
    const needle = query.toLocaleLowerCase("vi");
    let state = textSearchRef.current;
    if (state.query !== needle) {
      const matches = [];
      let from = 0;
      while (matches.length < 500) {
        const index = haystack.indexOf(needle, from);
        if (index < 0) break;
        matches.push(index);
        from = index + Math.max(1, needle.length);
      }
      state = { query: needle, matches, index: 0 };
      textSearchRef.current = state;
    }
    if (!state.matches.length) {
      return { total: 0, current: 0, message: "Không tìm thấy nội dung phù hợp." };
    }
    if (options.direction === "next") state.index = (state.index + 1) % state.matches.length;
    else if (options.direction === "prev") state.index = (state.index - 1 + state.matches.length) % state.matches.length;
    else state.index = 0;
    const start = state.matches[state.index];
    selectTextRange(start, start + needle.length);
    return { total: state.matches.length, current: state.index + 1, message: `Kết quả ${state.index + 1} / ${state.matches.length}` };
  }

  async function anchorCurrentFileHash() {
    if (!blob) return;
    setBlockchainBusy(true);
    try {
      const proof = await anchorOrVerifyFileHash(blob);
      if (proof.status === "anchored") {
        notify("Đã neo hash file lên Sepolia.");
        setBlockchainTx(proof.transactionHash);
      } else {
        const anchoredAt = new Date(proof.timestamp * 1000).toLocaleString("vi-VN");
        notify(`Hash khớp với bản đã neo trên Sepolia (${anchoredAt}).`);
      }
    } catch (cause) {
      console.error("Không thể neo hash file lên blockchain.", cause);
      notify(`Không thể neo hash: ${cause.message}`);
    } finally {
      setBlockchainBusy(false);
    }
  }

  function downloadBook() {
    if (!blob || !item) return;
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = item.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function createBookmark() {
    createAnnotation("bookmark").catch((cause) => notify(cause.message));
  }

  useReaderShortcuts({
    hasItem: Boolean(item),
    isPdf,
    isBook,
    isText,
    isImage,
    isAzw3,
    hasToc: computedToc.length > 0,
    canSearch: isPdf || isBook || isText,
    canAppearance: (isBook || isText) && Boolean(item),
    readerReady,
    zenMode,
    hasSelection: Boolean(selection),
    hasOpenPanel: annotationsOpen || searchOpen || shortcutsOpen || appearanceOpen || moreOpen || tocOpen,
    closeAllPanels,
    clearSelection: () => setSelection(null),
    toggleShortcuts,
    setZenMode,
    toggleFullscreen,
    toggleTranslate,
    cycleTheme,
    toggleAppearance,
    toggleToc,
    toggleAnnotations,
    createBookmark,
    toggleSearch,
    openSearch,
    increaseFont,
    decreaseFont,
    resetFont: () => setFontSize(DEFAULT_FONT_SIZE),
    pdfRef,
    azw3Ref,
    previousPage,
    nextPage,
  });

  const backLink = import.meta.env.BASE_URL;
  const canSearch = isPdf || isBook || isText;
  const canAppearance = (isBook || isText) && Boolean(item);

  return (
    <main className={`reader-app reader-theme-${theme}${zenMode ? " is-zen" : ""}`}>
      <ReaderHeader
        item={item}
        error={error}
        backLink={backLink}
        subtitle={headerSubtitle}
        progressDetails={progressDetails}
        hasToc={computedToc.length > 0}
        tocOpen={tocOpen}
        onToggleToc={toggleToc}
        translateMode={translateMode}
        onToggleTranslate={toggleTranslate}
        canTranslate={Boolean(item) && !isImage}
        searchOpen={searchOpen}
        onToggleSearch={toggleSearch}
        canSearch={canSearch}
        annotationsOpen={annotationsOpen}
        onToggleAnnotations={toggleAnnotations}
        annotationsCount={annotations.length}
        appearanceOpen={appearanceOpen}
        onToggleAppearance={toggleAppearance}
        canAppearance={canAppearance}
        moreOpen={moreOpen}
        onToggleMore={toggleMore}
        canBookmark={isPdf || isBook}
        onBookmark={createBookmark}
        bookmarkDisabled={!readerReady}
      />

      {zenMode && (
        <button
          type="button"
          className="reader-zen-exit"
          onClick={() => setZenMode(false)}
          aria-label="Thoát chế độ tập trung"
          title="Hiện lại thanh công cụ (Z hoặc Esc)"
        >
          <EyeOff size={15} />
          <span>Hiện thanh công cụ</span>
        </button>
      )}
      {readerWarning && <div className="reader-feature-warning" role="status">{readerWarning}</div>}

      <div className="reader-body">
        <ReaderTocSidebar
          open={tocOpen}
          items={computedToc}
          activeId={activeTocId}
          onSelect={selectTocEntry}
          onClose={() => setTocOpen(false)}
        />
        <section className={`reader-viewport${isPdf ? " pdf-viewport" : ""}${translateMode ? " is-translating" : ""}`}>
          {(loading || (blob && progressReady && (isPdf || isBook) && !readerReady && !error)) && (
            <div className="reader-loading">
              <LoaderCircle size={24} className="spin" />
              <span>Đang mở tài liệu…</span>
            </div>
          )}
          {error && (
            <div className="reader-error">
              <span className="reader-error-icon">!</span>
              <h2>Chưa mở được tài liệu</h2>
              <p>{error}</p>
              <a className="reader-return-link" href={backLink}>Quay về thư viện</a>
            </div>
          )}
          {blob && progressReady && isPdf && (
            <Suspense fallback={null}>
              <PdfReader ref={pdfRef} blob={blob} initialProgress={readingProgress} onProgress={handleProgress} onToc={setPdfToc} onReady={handleReady} />
            </Suspense>
          )}
          {blob && isImage && <div className="image-reader"><img src={objectUrl} alt={item.name} /></div>}
          {blob && isText && (
            <pre
              ref={textReaderRef}
              className="text-reader"
              style={{
                fontSize: `${fontSize}px`,
                lineHeight: lineHeightValue,
                fontFamily: fontFamilyValue,
                width: `min(100%, ${pageWidthValue}px)`,
              }}
              onScroll={handleTextScroll}
            >
              {textContent}
            </pre>
          )}
          {blob && progressReady && isEpub && (
            <Suspense fallback={null}>
              <EpubReader
                ref={epubRef}
                blob={blob}
                initialProgress={readingProgress}
                theme={theme}
                fontSize={fontSize}
                lineHeight={lineHeightValue}
                fontFamily={fontFamilyValue}
                pageWidth={pageWidthValue}
                onLocation={handleLocation}
                onProgress={handleProgress}
                onToc={setTocItems}
                onSection={setCurrentHref}
                onSelectText={handleSelectedText}
                onReady={handleReady}
              />
            </Suspense>
          )}
          {blob && progressReady && isAzw3 && (
            <Suspense fallback={null}>
              <Azw3Reader
                ref={azw3Ref}
                key={item.id}
                blob={blob}
                initialProgress={readingProgress}
                theme={theme}
                fontSize={fontSize}
                lineHeight={lineHeightValue}
                fontFamily={fontFamilyValue}
                pageWidth={pageWidthValue}
                chapterIndex={chapterIndex}
                onChapter={handleChapter}
                onNext={nextPage}
                onPrevious={previousPage}
                onProgress={handleProgress}
                onSelectText={handleSelectedText}
                onReady={handleReady}
              />
            </Suspense>
          )}

          {isBook && item && !zenMode && (
            <ReaderDock
              status={isAzw3 ? `Chương ${chapterIndex + 1} / ${chapterCount}` : location}
              percent={progressDetails?.percent}
              onPrevious={previousPage}
              onNext={nextPage}
              onOpenAppearance={canAppearance ? toggleAppearance : undefined}
            />
          )}
        </section>
      </div>

      {appearanceOpen && canAppearance && (
        <ReaderAppearance
          theme={theme}
          setTheme={setTheme}
          fontSize={fontSize}
          setFontSize={setFontSize}
          lineHeight={lineHeight}
          setLineHeight={setLineHeight}
          pageWidth={pageWidth}
          setPageWidth={setPageWidth}
          fontFamily={fontFamily}
          setFontFamily={setFontFamily}
          increaseFont={increaseFont}
          decreaseFont={decreaseFont}
          resetSettings={resetSettings}
        />
      )}

      {moreOpen && (
        <ReaderMoreMenu
          isPdf={isPdf}
          isBook={isBook}
          isImage={isImage}
          item={item}
          readerReady={readerReady}
          blob={blob}
          translateMode={translateMode}
          onToggleTranslate={() => { setMoreOpen(false); toggleTranslate(); }}
          onToggleAppearance={() => { setMoreOpen(false); toggleAppearance(); }}
          canAppearance={canAppearance}
          onBookmark={() => { setMoreOpen(false); createBookmark(); }}
          onToggleRead={() => { setMoreOpen(false); toggleRead(); }}
          onToggleZen={() => { setMoreOpen(false); setZenMode((current) => !current); }}
          fullscreen={fullscreen}
          onToggleFullscreen={toggleFullscreen}
          offlineAvailable={offlineAvailable}
          offlineBusy={offlineBusy}
          onToggleOffline={() => { setMoreOpen(false); toggleOfflineCopy(annotations); }}
          onDownload={() => { setMoreOpen(false); downloadBook(); }}
          hashRegistryConfigured={isHashRegistryConfigured}
          blockchainBusy={blockchainBusy}
          onAnchorHash={() => { setMoreOpen(false); anchorCurrentFileHash(); }}
          onOpenShortcuts={() => { setMoreOpen(false); toggleShortcuts(); }}
        />
      )}

      {translateMode && !zenMode && (
        <div className="reader-translate-hint" role="status">
          <Languages size={14} />
          <span>{isPdf ? "Bôi đen chữ trên trang PDF để dịch" : "Bôi đen đoạn văn để dịch"} · Anh ⇄ Việt</span>
          <button type="button" onClick={() => setTranslateMode(false)}>Tắt</button>
        </div>
      )}
      {selection && <TranslatePopover key={selection.text} selection={selection} onClose={() => setSelection(null)} />}
      <ReaderAnnotations
        open={annotationsOpen}
        annotations={annotations}
        onClose={() => setAnnotationsOpen(false)}
        onBookmark={createBookmark}
        onCreate={(body) => createAnnotation("note", body)}
        onDelete={deleteAnnotation}
        onJump={jumpTo}
      />
      <ReaderSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSearch={searchDocument}
        canNavigate={isPdf || isBook || isText}
      />
      {shortcutsOpen && <ReaderShortcuts onClose={() => setShortcutsOpen(false)} />}
      {offlineCopyActive && <div className="reader-offline-indicator" role="status">Đang đọc bản đã lưu trên thiết bị</div>}
      {toast && (
        <div className="reader-toast" role="status">
          {toast}
          {blockchainTx && <a href={`https://sepolia.etherscan.io/tx/${blockchainTx}`} target="_blank" rel="noreferrer">Xem giao dịch</a>}
        </div>
      )}
    </main>
  );
}
