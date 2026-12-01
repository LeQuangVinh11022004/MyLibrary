import { useDeferredValue, useMemo, useRef, useState } from "react";
import { ArrowDownAZ, BookMarked, BookOpen, Check, Grid2X2, List, Plus, Sparkles, UploadCloud } from "lucide-react";
import { AuthModal } from "./components/AuthModal";
import { DocumentGrid } from "./components/DocumentGrid";
import { FolderDialog } from "./components/FolderDialog";
import { Sidebar } from "./components/Sidebar";
import { Toast } from "./components/Toast";
import { TopBar } from "./components/TopBar";
import { useAuth } from "./hooks/useAuth";
import { useFolderIndex } from "./hooks/useFolderIndex";
import { useLibrary } from "./hooks/useLibrary";
import { useToast } from "./hooks/useToast";
import { isSupabaseConfigured, supabaseSetupMessage } from "./lib/supabase";
import { getFileKind, getDocumentProgress } from "./lib/library-utils";
import "./styles.css";
import "./styles-v2.css";

const VIEW_LABELS = {
  all: ["Tất cả sách", "Mọi cuốn sách và tài liệu, được sắp xếp gọn gàng."],
  recent: ["Đọc gần đây", "Tiếp tục với những tài liệu bạn vừa mở."],
  favorites: ["Yêu thích", "Những cuốn bạn muốn giữ gần bên."],
  unread: ["Chưa đọc", "Một vài điều thú vị vẫn đang chờ bạn."],
};

const READABLE_EXTENSIONS = new Set(["pdf", "epub", "azw3", "txt", "md", "csv", "json", "log", "jpg", "jpeg", "png", "gif", "webp", "svg"]);

function isReadableDocument(document) {
  const extension = document.name.split(".").pop()?.toLowerCase() || "";
  return READABLE_EXTENSIONS.has(extension)
    || document.type === "application/pdf"
    || document.type?.startsWith("image/")
    || document.type?.startsWith("text/");
}

function hasFiles(event) {
  return Array.from(event.dataTransfer?.types || []).includes("Files");
}

const TYPE_FILTERS = [
  { id: "all", label: "Mọi loại" },
  { id: "PDF", label: "PDF" },
  { id: "EBOOK", label: "Sách điện tử" },
  { id: "TEXT", label: "Văn bản" },
  { id: "IMAGE", label: "Hình ảnh" },
  { id: "OTHER", label: "Khác" },
];

const PROGRESS_FILTERS = [
  { id: "all", label: "Mọi tiến độ" },
  { id: "not-started", label: "Chưa bắt đầu" },
  { id: "in-progress", label: "Đang đọc" },
  { id: "done", label: "Đã đọc xong" },
];

function documentCategory(document) {
  const kind = getFileKind(document).label;
  if (kind === "PDF") return "PDF";
  if (["EPUB", "AZW3", "MOBI", "AZW"].includes(kind)) return "EBOOK";
  if (kind === "ẢNH") return "IMAGE";
  const extension = document.name.split(".").pop()?.toLowerCase() || "";
  if (document.type?.startsWith("text/") || ["txt", "md", "csv", "json", "log"].includes(extension)) return "TEXT";
  return "OTHER";
}

export default function App() {
  const { message: toast, notify, dismiss: dismissToast } = useToast();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [view, setView] = useState("all");
  const [folderId, setFolderId] = useState(null);
  const [sort, setSort] = useState("newest");
  const [layout, setLayout] = useState("grid");
  const [typeFilter, setTypeFilter] = useState("all");
  const [progressFilter, setProgressFilter] = useState("all");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInput = useRef(null);
  const folderInput = useRef(null);
  const dragDepth = useRef(0);

  const auth = useAuth(notify);
  const library = useLibrary(auth.user, notify);
  const folderIndex = useFolderIndex(library.folders, library.documents);

  const visibleDocuments = useMemo(() => {
    let items = [...library.documents];
    if (folderId) items = items.filter((item) => item.folderId === folderId);
    else if (view === "favorites") items = items.filter((item) => item.favorite);
    else if (view === "unread") items = items.filter((item) => item.status !== "read");
    else if (view === "recent") {
      items = items
        .filter((item) => item.lastOpened)
        .sort((a, b) => b.lastOpened - a.lastOpened)
        .slice(0, 20);
    }

    const query = deferredSearch.trim().toLocaleLowerCase("vi");
    if (query) {
      items = items.filter((item) => item.name.toLocaleLowerCase("vi").includes(query)
        || item.relativePath.toLocaleLowerCase("vi").includes(query)
        || folderIndex.pathOf(item.folderId).toLocaleLowerCase("vi").includes(query));
    }

    if (typeFilter !== "all") {
      items = items.filter((item) => documentCategory(item) === typeFilter);
    }

    if (progressFilter !== "all") {
      items = items.filter((item) => {
        const progress = getDocumentProgress(item.progress);
        if (progressFilter === "not-started") return progress === null || progress <= 0;
        if (progressFilter === "in-progress") return progress !== null && progress > 0 && progress < 100;
        if (progressFilter === "done") return progress !== null && progress >= 100;
        return true;
      });
    }

    if (view !== "recent" || folderId) {
      if (sort === "name") items.sort((a, b) => a.name.localeCompare(b.name, "vi"));
      else if (sort === "oldest") items.sort((a, b) => a.addedAt - b.addedAt);
      else if (sort === "opened") items.sort((a, b) => (b.lastOpened || 0) - (a.lastOpened || 0));
      else if (sort === "progress") items.sort((a, b) => (getDocumentProgress(b.progress) ?? -1) - (getDocumentProgress(a.progress) ?? -1));
      else items.sort((a, b) => b.addedAt - a.addedAt);
    }
    return items;
  }, [deferredSearch, folderId, folderIndex, library.documents, progressFilter, sort, typeFilter, view]);

  const currentView = useMemo(() => {
    if (folderId) {
      const path = folderIndex.pathOf(folderId) || "Thư mục";
      return [path, "Tài liệu trong thư mục này."];
    }
    return VIEW_LABELS[view];
  }, [folderId, folderIndex, view]);

  const readCount = useMemo(
    () => library.documents.reduce((total, item) => total + (item.status === "read" ? 1 : 0), 0),
    [library.documents],
  );

  const readingInsights = useMemo(() => {
    let inProgress = 0;
    let done = 0;
    let progressTotal = 0;
    let tracked = 0;
    for (const item of library.documents) {
      const progress = getDocumentProgress(item.progress);
      if (progress === null) continue;
      tracked += 1;
      progressTotal += progress;
      if (progress > 0 && progress < 100) inProgress += 1;
      if (progress >= 100) done += 1;
    }
    const average = tracked ? Math.round(progressTotal / tracked) : 0;
    return { inProgress, done, tracked, average };
  }, [library.documents]);

  const recentDocument = useMemo(() => {
    let latest = null;
    for (const item of library.documents) {
      if (!item.lastOpened || !isReadableDocument(item)) continue;
      if (!latest || item.lastOpened > latest.lastOpened) latest = item;
    }
    return latest;
  }, [library.documents]);

  function requireUser() {
    if (!isSupabaseConfigured) {
      notify(supabaseSetupMessage);
      return false;
    }
    if (!auth.user) {
      auth.openAuth();
      return false;
    }
    return true;
  }

  function chooseUpload(folder = false) {
    if (!requireUser()) return;
    (folder ? folderInput : fileInput).current?.click();
  }

  async function uploadFiles(files, isFolderUpload = false) {
    if (!files?.length) return;
    try {
      await library.uploadFiles(files, folderId, isFolderUpload);
    } catch (error) {
      console.error("Không thể tải tài liệu lên.", error);
      notify(`Không thể tải lên: ${error.message}`);
    }
  }

  async function uploadSelection(event, isFolderUpload = false) {
    const input = event.currentTarget;
    if (!input.files?.length) return;
    try {
      await uploadFiles(input.files, isFolderUpload);
    } finally {
      input.value = "";
    }
  }

  function handleDragEnter(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current += 1;
    if (dragDepth.current === 1) setDragActive(true);
  }

  function handleDragOver(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }

  function handleDragLeave() {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  }

  async function handleDrop(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragActive(false);
    if (!requireUser()) return;
    await uploadFiles(event.dataTransfer?.files);
  }

  async function createFolder(name) {
    if (!requireUser()) throw new Error("Đăng nhập để tạo thư mục.");
    const duplicate = library.folders.some((folder) => folder.parentId === folderId
      && folder.name.toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"));
    if (duplicate) throw new Error("Thư mục này đã tồn tại tại vị trí hiện tại.");
    const createdFolderId = await library.createFolder(name, folderId);
    setFolderId(createdFolderId);
    setView("all");
  }

  function openDocument(document) {
    if (!requireUser()) return;
    if (!document?.id) {
      notify("Không tìm thấy mã tài liệu. Hãy tải lại thư viện rồi thử lại.");
      return;
    }
    try {
      window.sessionStorage.setItem("trang-sach-current-document-id", document.id);
    } catch (error) {
      console.warn("Không thể lưu tạm mã tài liệu.", error);
    }
    const url = new URL(`${import.meta.env.BASE_URL}reader.html`, window.location.origin);
    url.searchParams.set("id", document.id);
    window.location.assign(url.href);
  }

  async function runAction(action, successMessage) {
    try {
      await action();
      if (successMessage) notify(successMessage);
    } catch (error) {
      console.error("Không thể hoàn tất thao tác thư viện.", error);
      notify(`Thao tác thất bại: ${error.message}`);
    }
  }

  async function signOut() {
    try {
      await auth.signOut();
      setFolderId(null);
      setView("all");
      notify("Đã đăng xuất.");
    } catch (error) {
      console.error("Không thể đăng xuất.", error);
      notify(`Không thể đăng xuất: ${error.message}`);
    }
  }

  function selectView(nextView) {
    setView(nextView);
    setFolderId(null);
    setSidebarOpen(false);
  }

  function selectFolder(nextFolder) {
    setFolderId(nextFolder);
    setView("all");
    setSidebarOpen(false);
  }

  const hasDocuments = library.documents.length > 0;
  const uploadTotal = library.uploadProgress?.total || 0;
  const uploadDone = library.uploadProgress?.done || 0;

  return (
    <div
      className={`app-shell${dragActive ? " is-dragging" : ""}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <Sidebar
        user={auth.user}
        sessions={auth.sessions}
        maxSessions={auth.maxSessions}
        view={view}
        folderId={folderId}
        folders={library.folders}
        documents={library.documents}
        folderIndex={folderIndex}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onViewChange={selectView}
        onFolderSelect={selectFolder}
        onUpload={() => chooseUpload(false)}
        onUploadFolder={() => chooseUpload(true)}
        onCreateFolder={() => requireUser() && setFolderDialogOpen(true)}
        onAuth={auth.openAuth}
        onSignOut={signOut}
        onRevokeOtherSessions={auth.revokeOtherSessions}
      />
      <main className="main-content">
        <TopBar
          user={auth.user}
          search={search}
          onSearch={setSearch}
          onMenu={() => setSidebarOpen(true)}
          onUpload={() => chooseUpload(false)}
          onAuth={auth.openAuth}
          onSignOut={signOut}
          uploading={library.uploading}
          title={currentView[0]}
        />
        <div className="page-content">
          {!isSupabaseConfigured && (
            <div className="connection-banner" role="status">
              <Sparkles size={18} />
              <span>{supabaseSetupMessage}</span>
            </div>
          )}
          {library.uploading && (
            <div className="upload-banner" role="status">
              <div className="upload-banner-text">
                <span>Đang tải tệp lên thư viện. Không đóng trang cho đến khi hoàn tất.</span>
                {uploadTotal > 0 && <strong>{uploadDone}/{uploadTotal}</strong>}
              </div>
              {uploadTotal > 0 && (
                <div className="upload-progress-track" aria-hidden="true">
                  <i style={{ width: `${Math.round((uploadDone / uploadTotal) * 100)}%` }} />
                </div>
              )}
            </div>
          )}

          <section className={`hero${hasDocuments ? " is-compact" : ""}`}>
            <div className="hero-copy">
              <span className="eyebrow"><Sparkles size={14} /> {hasDocuments ? "TIẾP TỤC HÀNH TRÌNH" : "MỘT GÓC NHỎ DÀNH CHO NHỮNG ĐIỀU HAY"}</span>
              {hasDocuments ? (
                <>
                  <h1>Một trang nữa,<br /><em>một điều mới.</em></h1>
                  <p>{recentDocument ? `Bạn đang đọc “${recentDocument.name}”. Tiếp tục từ nơi đã dừng lại.` : "Thư viện của bạn đã sẵn sàng. Chọn một cuốn và bắt đầu."}</p>
                </>
              ) : (
                <>
                  <h1>Mở một trang sách,<br /><em>mở một chân trời.</em></h1>
                  <p>Sách, tài liệu và những ý tưởng bạn muốn giữ lại — tất cả trong thư viện riêng.</p>
                </>
              )}
            </div>
            <div className="hero-art" aria-hidden="true">
              <span className="hero-orbit orbit-one" /><span className="hero-orbit orbit-two" />
              <span className="hero-sun" />
              <span className="hero-book hero-book-back"><i /><i /><i /></span>
              <span className="hero-book hero-book-front"><i /><i /><i /></span>
              <span className="hero-star star-one">✦</span><span className="hero-star star-two">✧</span>
            </div>
            <div className="hero-actions">
              {recentDocument && (
                <button className="button button-quiet hero-continue" type="button" onClick={() => openDocument(recentDocument)} title={recentDocument.name}>
                  <BookOpen size={17} /> Đọc tiếp
                </button>
              )}
              <button className="button button-primary hero-upload" type="button" onClick={() => chooseUpload(false)}><Plus size={18} /> Thêm tài liệu</button>
            </div>
          </section>

          <section className="stats-row" aria-label="Tổng quan thư viện">
            <article className="stat-card stat-books"><span className="stat-icon"><BookOpen size={19} /></span><div><span>TÀI LIỆU</span><strong>{library.documents.length}</strong></div><small>đang lưu giữ</small></article>
            <article className="stat-card stat-folders"><span className="stat-icon"><BookMarked size={19} /></span><div><span>THƯ MỤC</span><strong>{library.folders.length}</strong></div><small>được sắp xếp</small></article>
            <article className="stat-card stat-read"><span className="stat-icon"><Check size={19} /></span><div><span>ĐÃ ĐỌC</span><strong>{readCount}</strong></div><small>mỗi trang là một bước</small></article>
            <article className="stat-card stat-reading"><span className="stat-icon"><BookOpen size={19} /></span><div><span>ĐANG ĐỌC</span><strong>{readingInsights.inProgress}</strong></div><small>{readingInsights.tracked ? `tiến độ TB ${readingInsights.average}%` : "chưa có tiến độ"}</small></article>
          </section>

          <section className="library-section">
            <div className="section-heading">
              <div>
                <span className="eyebrow section-eyebrow">BỘ SƯU TẬP CỦA BẠN</span>
                <h2>{currentView[0]} <span>{visibleDocuments.length}</span></h2>
                <p>{currentView[1]}</p>
              </div>
              <div className="library-tools">
                <label className="sort-control"><ArrowDownAZ size={17} /><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sắp xếp tài liệu"><option value="newest">Mới thêm</option><option value="name">Tên A–Z</option><option value="opened">Vừa đọc</option><option value="progress">Tiến độ đọc</option><option value="oldest">Cũ nhất</option></select></label>
                <label className="sort-control type-filter-control"><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Lọc theo loại tài liệu">{TYPE_FILTERS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
                <label className="sort-control type-filter-control"><select value={progressFilter} onChange={(event) => setProgressFilter(event.target.value)} aria-label="Lọc theo tiến độ đọc">{PROGRESS_FILTERS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
                <div className="layout-switch" role="group" aria-label="Kiểu hiển thị">
                  <button className={layout === "grid" ? "selected" : ""} type="button" onClick={() => setLayout("grid")} aria-label="Hiển thị dạng lưới"><Grid2X2 size={17} /></button>
                  <button className={layout === "list" ? "selected" : ""} type="button" onClick={() => setLayout("list")} aria-label="Hiển thị dạng danh sách"><List size={18} /></button>
                </div>
              </div>
            </div>
            {library.loading && !library.documents.length ? (
              <DocumentGrid documents={[]} folders={[]} loading />
            ) : (
              <DocumentGrid
                documents={visibleDocuments}
                folders={library.folders}
                folderIndex={folderIndex}
                layout={layout}
                loading={false}
                searching={Boolean(search) || typeFilter !== "all" || progressFilter !== "all"}
                emptyTitle={folderId ? "Thư mục này đang trống" : undefined}
                emptyMessage={folderId ? "Thêm tài liệu hoặc kéo thả tệp vào đây để bắt đầu." : undefined}
                onOpen={openDocument}
                onFavorite={(id) => runAction(() => library.toggleFavorite(id))}
                onDownload={(item) => runAction(() => library.downloadDocument(item))}
                onDelete={(id) => runAction(() => library.deleteDocument(id))}
                onRead={(id) => runAction(() => library.toggleRead(id))}
                onUpload={() => chooseUpload(false)}
                onLogin={!auth.user ? auth.openAuth : null}
                onClearSearch={() => { setSearch(""); setTypeFilter("all"); setProgressFilter("all"); }}
              />
            )}
          </section>
          <footer className="page-footer"><span>Đọc chậm thôi, điều hay sẽ ở lại.</span><span><i /> Thư viện cá nhân · lưu trữ riêng tư</span></footer>
        </div>
      </main>

      {dragActive && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay-card">
            <UploadCloud size={34} strokeWidth={1.5} />
            <strong>Thả tệp để thêm vào thư viện</strong>
            <span>{folderId ? `Vào thư mục “${folderIndex.nameOf(folderId)}”` : "Vào thư viện của bạn"}</span>
          </div>
        </div>
      )}

      <input ref={fileInput} className="visually-hidden" type="file" multiple onChange={uploadSelection} />
      <input ref={folderInput} className="visually-hidden" type="file" webkitdirectory="" multiple onChange={(event) => uploadSelection(event, true)} />
      <AuthModal
        open={auth.authOpen}
        initialCode={auth.initialCode}
        createdCode={auth.createdCode}
        onClose={auth.closeAuth}
        onAuthenticate={auth.authenticate}
      />
      <FolderDialog
        open={folderDialogOpen}
        onClose={() => setFolderDialogOpen(false)}
        onCreate={createFolder}
      />
      <Toast message={toast} onClose={dismissToast} />
    </div>
  );
}
