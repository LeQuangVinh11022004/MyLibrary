import { useEffect, useRef } from "react";

function isTypingTarget(event) {
  const tag = event.target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || event.target?.isContentEditable;
}

/**
 * Global keyboard shortcuts. The listener is attached once and reads the
 * latest handlers from a ref, so reading state changes never re-bind it.
 */
export function useReaderShortcuts(handlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    function onKeyDown(event) {
      const h = handlersRef.current;

      if (isTypingTarget(event)) {
        if (event.key === "Escape") h.closeAllPanels?.();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "f") {
        if (h.canSearch) {
          event.preventDefault();
          h.openSearch?.();
        }
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      switch (event.key) {
        case "Escape":
          if (h.hasSelection) h.clearSelection?.();
          else if (h.hasOpenPanel) h.closeAllPanels?.();
          else if (h.zenMode) h.setZenMode?.(false);
          return;
        case "?":
          event.preventDefault();
          h.toggleShortcuts?.();
          return;
        case "z":
        case "Z":
          if (h.hasItem) h.setZenMode?.((current) => !current);
          return;
        case "f":
        case "F":
          event.preventDefault();
          h.toggleFullscreen?.();
          return;
        case "d":
        case "D":
          if (h.hasItem && !h.isImage) h.toggleTranslate?.();
          return;
        case "t":
        case "T":
          if (h.isBook || h.isText) h.cycleTheme?.();
          return;
        case "a":
        case "A":
          if (h.canAppearance) h.toggleAppearance?.();
          return;
        case "m":
        case "M":
          if (h.hasToc) h.toggleToc?.();
          return;
        case "n":
        case "N":
          if (h.hasItem) h.toggleAnnotations?.();
          return;
        case "b":
        case "B":
          if ((h.isPdf || h.isBook) && h.readerReady) h.createBookmark?.();
          return;
        case "/":
          if (h.canSearch) {
            event.preventDefault();
            h.toggleSearch?.();
          }
          return;
        case "+":
        case "=":
          if (h.isPdf) h.pdfRef?.current?.zoomIn?.();
          else if (h.isBook || h.isText) h.increaseFont?.();
          return;
        case "-":
        case "_":
          if (h.isPdf) h.pdfRef?.current?.zoomOut?.();
          else if (h.isBook || h.isText) h.decreaseFont?.();
          return;
        case "0":
          if (h.isPdf) h.pdfRef?.current?.resetZoom?.();
          else if (h.isBook || h.isText) h.resetFont?.();
          return;
        case "ArrowLeft":
        case "PageUp":
        case "k":
        case "K":
          if (h.isPdf || h.isBook) {
            event.preventDefault();
            h.previousPage?.();
          }
          return;
        case "ArrowRight":
        case "PageDown":
        case "j":
        case "J":
          if (h.isPdf || h.isBook) {
            event.preventDefault();
            h.nextPage?.();
          }
          return;
        case " ":
          if (h.isPdf || h.isBook) {
            event.preventDefault();
            if (event.shiftKey) h.previousPage?.();
            else h.nextPage?.();
          }
          return;
        case "Home":
          if (h.isPdf) { event.preventDefault(); h.pdfRef?.current?.first?.(); }
          else if (h.isAzw3) { event.preventDefault(); h.azw3Ref?.current?.first?.(); }
          return;
        case "End":
          if (h.isPdf) { event.preventDefault(); h.pdfRef?.current?.last?.(); }
          else if (h.isAzw3) { event.preventDefault(); h.azw3Ref?.current?.last?.(); }
          return;
        default:
          break;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
