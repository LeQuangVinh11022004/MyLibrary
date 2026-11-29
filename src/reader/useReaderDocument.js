import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { cacheDocument, getCachedDocument, removeCachedDocument } from "../lib/offline-cache";
import { fetchRedisReaderPreferences, fetchRedisReadingProgress, saveRedisReadingProgress } from "../lib/redis-api";
import { getExtension, isNetworkFailure, TEXT_PREVIEW_BYTES } from "./reader-constants";
import { loadReadingProgress, saveReadingProgress } from "./reading-progress";

const VALID_PROGRESS_FORMATS = new Set(["epub", "pdf", "azw3", "text"]);

function isValidProgress(progress) {
  return Boolean(progress && VALID_PROGRESS_FORMATS.has(progress.format));
}

/**
 * Loads a document, its reading progress, annotations and offline copy.
 * Kept separate from the reader UI so the presentation layer stays small.
 */
export function useReaderDocument({ notify, isOnline }) {
  const [item, setItem] = useState(null);
  const [blob, setBlob] = useState(null);
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [progressReady, setProgressReady] = useState(false);
  const [readingProgress, setReadingProgress] = useState(null);
  const [annotations, setAnnotations] = useState([]);
  const [annotationsAvailable, setAnnotationsAvailable] = useState(true);
  const [readerWarning, setReaderWarning] = useState("");
  const [offlineAvailable, setOfflineAvailable] = useState(false);
  const [offlineCopyActive, setOfflineCopyActive] = useState(false);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [textContent, setTextContent] = useState("");
  const [textTruncated, setTextTruncated] = useState(false);
  const [remotePreferences, setRemotePreferences] = useState(null);

  const identityRef = useRef(null);
  const writeWarningRef = useRef(false);
  const syncWarningRef = useRef(false);
  const latestProgressRef = useRef(null);

  const extension = getExtension(item?.name);
  const isPdf = extension === "pdf" || item?.content_type === "application/pdf";
  const isEpub = extension === "epub";
  const isAzw3 = extension === "azw3";
  const isBook = isEpub || isAzw3;
  const isImage = item?.content_type?.startsWith("image/")
    || ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(extension);
  const isText = item?.content_type?.startsWith("text/")
    || ["txt", "md", "csv", "json", "log"].includes(extension);

  const handleProgress = useCallback((progress) => {
    latestProgressRef.current = progress;
    setReadingProgress(progress);
    const identity = identityRef.current;
    if (!identity) return;
    try {
      saveReadingProgress(identity.userId, identity.documentId, progress);
    } catch (cause) {
      console.error("Không thể lưu tiến độ đọc trên thiết bị này.", cause);
      if (!writeWarningRef.current) {
        writeWarningRef.current = true;
        notify("Không lưu được tiến độ đọc trên thiết bị này.");
      }
    }
  }, [notify]);

  const flushProgress = useCallback(async () => {
    const identity = identityRef.current;
    const progress = latestProgressRef.current;
    if (!identity || !progress) return;
    try {
      saveReadingProgress(identity.userId, identity.documentId, progress);
    } catch {
      // Local storage can be unavailable in private mode; ignore on unload.
    }
    if (!window.navigator.onLine) return;
    try {
      await Promise.all([
        saveRedisReadingProgress(identity.userId, identity.documentId, progress),
        supabase.from("library_documents")
          .update({ reading_progress: progress })
          .eq("id", identity.documentId),
      ]);
    } catch {
      // Best-effort flush when the tab is closing.
    }
  }, []);

  useEffect(() => {
    let active = true;
    setProgressReady(false);
    setAnnotationsAvailable(true);
    setReaderWarning("");
    identityRef.current = null;
    writeWarningRef.current = false;

    async function loadDocument() {
      try {
        const url = new URL(window.location.href);
        let id = url.searchParams.get("id");
        if (!id) {
          try {
            id = window.sessionStorage.getItem("trang-sach-current-document-id");
          } catch (storageError) {
            console.warn("Không thể đọc mã tài liệu tạm.", storageError);
          }
        }
        if (!id) throw new Error("Thiếu mã tài liệu. Trở về thư viện và mở sách lại.");
        if (!url.searchParams.has("id")) {
          url.searchParams.set("id", id);
          window.history.replaceState(null, "", url);
        }
        if (!supabase) throw new Error("Chưa cấu hình Supabase. Hãy tạo .env.local từ .env.example rồi chạy lại ứng dụng.");
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session?.user) throw new Error("Phiên đăng nhập chưa có trên thiết bị này. Trở về thư viện và đăng nhập lại.");
        const currentUser = sessionData.session.user;

        let cachedDocument = null;
        try {
          cachedDocument = await getCachedDocument(currentUser.id, id);
        } catch (cacheError) {
          console.warn("Không thể kiểm tra bản offline.", cacheError);
        }

        const { data: onlineDocument, error: documentError } = await supabase.from("library_documents")
          .select("id,name,content_type,size_bytes,storage_path,status,reading_progress")
          .eq("id", id).eq("owner_id", currentUser.id).single();
        if (documentError && (!cachedDocument?.metadata || !isNetworkFailure(documentError))) throw documentError;
        const document = documentError ? cachedDocument.metadata : onlineDocument;

        const ext = getExtension(document.name);
        const isImageFile = document.content_type?.startsWith("image/")
          || ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ext);
        const isTextFile = document.content_type?.startsWith("text/")
          || ["txt", "md", "csv", "json", "log"].includes(ext);
        if (!["pdf", "epub", "azw3"].includes(ext)
            && document.content_type !== "application/pdf"
            && !isImageFile && !isTextFile) {
          throw new Error("Định dạng này chưa xem trực tiếp được. Hãy tải xuống để mở bằng ứng dụng phù hợp.");
        }

        const cachedBlobMatches = Boolean(cachedDocument?.blob
          && cachedDocument.metadata?.storage_path === document.storage_path
          && Number(cachedDocument.metadata?.size_bytes) === Number(document.size_bytes));
        const [annotationResult, downloadResult] = await Promise.all([
          supabase.from("reader_annotations")
            .select("id,kind,body,location,created_at")
            .eq("owner_id", currentUser.id).eq("document_id", document.id)
            .order("created_at", { ascending: false }),
          cachedBlobMatches
            ? Promise.resolve({ data: null, error: null })
            : supabase.storage.from("library-files").download(document.storage_path),
        ]);

        const { data: onlineAnnotations, error: annotationError } = annotationResult;
        const missingAnnotationsTable = annotationError?.code === "PGRST205"
          || /could not find the table ['"]?public\.reader_annotations|relation ['"]?public\.reader_annotations.*does not exist/i.test(annotationError?.message || "");
        if (annotationError && !missingAnnotationsTable
            && (!cachedDocument?.annotations || !isNetworkFailure(annotationError))) throw annotationError;
        const annotationRows = missingAnnotationsTable
          ? []
          : annotationError ? cachedDocument.annotations : onlineAnnotations;

        const { data: downloadedBlob, error: downloadError } = downloadResult;
        if (downloadError && (!cachedBlobMatches || !isNetworkFailure(downloadError))) throw downloadError;
        const fileBlob = cachedBlobMatches ? cachedDocument.blob : downloadError ? cachedDocument.blob : downloadedBlob;

        if (!active) return;

        const [redisProgress, redisPrefs] = await Promise.all([
          fetchRedisReadingProgress(currentUser.id, document.id),
          fetchRedisReaderPreferences(currentUser.id),
        ]);
        if (!active) return;
        setRemotePreferences(redisPrefs);

        const localProgress = loadReadingProgress(currentUser.id, document.id);
        const storedProgress = isValidProgress(document.reading_progress) ? document.reading_progress : null;
        const candidates = [localProgress, redisProgress, storedProgress].filter(isValidProgress);
        candidates.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        const savedProgress = candidates[0] || null;

        identityRef.current = { userId: currentUser.id, documentId: document.id };
        latestProgressRef.current = savedProgress;
        setReadingProgress(savedProgress);
        setProgressReady(true);
        setUser(currentUser);
        setItem(document);
        setBlob(fileBlob);
        setAnnotations(annotationRows.map((row) => ({
          id: row.id,
          kind: row.kind,
          body: row.body,
          location: row.location,
          createdAt: row.created_at,
        })));

        if (missingAnnotationsTable) {
          setAnnotationsAvailable(false);
          setReaderWarning("Thiếu bảng reader_annotations trên Supabase. Sách vẫn mở được, nhưng dấu trang và ghi chú chưa dùng được. Chạy migration supabase/migrations/20261027000000_reader_features.sql trong Supabase SQL Editor.");
          console.error("Thiếu bảng public.reader_annotations. Hãy chạy migration Supabase cho tính năng reader.");
        }

        setOfflineAvailable(cachedBlobMatches);
        setOfflineCopyActive(cachedBlobMatches || Boolean(downloadError));
        setLoading(false);

        if (!documentError) {
          supabase.from("library_documents")
            .update({ last_opened: new Date().toISOString() })
            .eq("id", document.id)
            .then(({ error: updateError }) => {
              if (updateError) {
                console.error("Không thể cập nhật lần mở gần nhất.", updateError);
                notify(`Đã mở sách nhưng không cập nhật được lịch sử: ${updateError.message}`);
              }
            });
        }
      } catch (cause) {
        if (!active) return;
        console.error("Không thể mở tài liệu.", cause);
        setError(cause.message || "Không thể tải tài liệu từ Supabase.");
        setLoading(false);
      }
    }

    loadDocument();
    return () => { active = false; };
  }, [notify]);

  useEffect(() => {
    if (!progressReady || !item || !user || !readingProgress) return undefined;
    if (!isOnline) {
      if (!syncWarningRef.current) {
        syncWarningRef.current = true;
        notify("Đang offline; tiến độ sẽ đồng bộ khi có mạng trở lại.");
      }
      return undefined;
    }
    const timer = window.setTimeout(async () => {
      saveRedisReadingProgress(user.id, item.id, readingProgress);
      try {
        const { error: syncError } = await supabase.from("library_documents")
          .update({ reading_progress: readingProgress }).eq("id", item.id);
        if (syncError) throw syncError;
        syncWarningRef.current = false;
      } catch (syncError) {
        console.error("Không thể đồng bộ tiến độ đọc.", syncError);
        if (!syncWarningRef.current) {
          syncWarningRef.current = true;
          notify("Tiến độ đã lưu trên thiết bị nhưng chưa đồng bộ được.");
        }
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [isOnline, item, notify, progressReady, readingProgress, user]);

  useEffect(() => {
    let active = true;
    setTextContent("");
    setTextTruncated(false);
    if (!blob || !isText) return undefined;
    const preview = blob.size > TEXT_PREVIEW_BYTES ? blob.slice(0, TEXT_PREVIEW_BYTES) : blob;
    preview.text()
      .then((content) => {
        if (!active) return;
        setTextContent(content);
        setTextTruncated(blob.size > TEXT_PREVIEW_BYTES);
      })
      .catch((cause) => {
        if (active) setError(`Không thể đọc văn bản: ${cause.message}`);
      });
    return () => { active = false; };
  }, [blob, isText]);

  const toggleOfflineCopy = useCallback(async (annotationsToCache = []) => {
    if (!item || !user || !blob) return;
    setOfflineBusy(true);
    try {
      if (offlineAvailable) {
        await removeCachedDocument(user.id, item.id);
        setOfflineAvailable(false);
        if (offlineCopyActive) setOfflineCopyActive(false);
        notify("Đã xóa bản lưu offline trên thiết bị này.");
      } else {
        await cacheDocument(user.id, item.id, blob, item, annotationsToCache);
        setOfflineAvailable(true);
        notify("Đã lưu tài liệu để đọc offline trên thiết bị này.");
      }
    } catch (cause) {
      console.error("Không thể cập nhật bản lưu offline.", cause);
      notify(`Không thể lưu offline: ${cause.message}`);
    } finally {
      setOfflineBusy(false);
    }
  }, [blob, item, notify, offlineAvailable, offlineCopyActive, user]);

  return {
    item,
    setItem,
    blob,
    user,
    error,
    setError,
    loading,
    setLoading,
    progressReady,
    readingProgress,
    annotations,
    setAnnotations,
    annotationsAvailable,
    readerWarning,
    offlineAvailable,
    offlineCopyActive,
    offlineBusy,
    textContent,
    textTruncated,
    remotePreferences,
    extension,
    isPdf,
    isEpub,
    isAzw3,
    isBook,
    isImage,
    isText,
    handleProgress,
    flushProgress,
    toggleOfflineCopy,
  };
}
