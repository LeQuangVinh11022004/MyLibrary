import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Clock3, Database, Folder, FolderPlus, Heart, LibraryBig, Plus, RefreshCw, ShieldAlert, Upload, X } from "lucide-react";
import { buildFolderIndex } from "../lib/folder-index";
import { fetchApiHealth } from "../lib/redis-api";

const NAV_ITEMS = [
  { id: "all", label: "Tất cả sách", icon: LibraryBig },
  { id: "recent", label: "Đọc gần đây", icon: Clock3 },
  { id: "favorites", label: "Yêu thích", icon: Heart },
  { id: "unread", label: "Chưa đọc", icon: BookOpen },
];

export function Sidebar({
  user, sessions = [], maxSessions = 3, view, folderId, folders = [], documents = [], folderIndex,
  open, onClose, onViewChange, onFolderSelect, onUpload, onUploadFolder, onCreateFolder, onAuth, onSignOut,
  onRevokeOtherSessions,
}) {
  const [apiHealth, setApiHealth] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const computedIndex = useMemo(
    () => (folderIndex ? null : buildFolderIndex(folders, documents)),
    [documents, folderIndex, folders],
  );
  const index = folderIndex || computedIndex;

  const navCounts = useMemo(() => {
    let read = 0;
    let favorites = 0;
    let recent = 0;
    for (const document of documents) {
      if (document.status === "read") read += 1;
      if (document.favorite) favorites += 1;
      if (document.lastOpened) recent += 1;
    }
    return {
      all: documents.length,
      recent,
      favorites,
      unread: documents.length - read,
    };
  }, [documents]);

  const checkHealth = useCallback(async () => {
    setCheckingHealth(true);
    try {
      setApiHealth(await fetchApiHealth());
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const timer = window.setInterval(checkHealth, 30000);
    return () => window.clearInterval(timer);
  }, [checkHealth]);

  const redisConnected = apiHealth?.redis === "connected";
  const libraryHint = user?.user_metadata?.library_id_hint;
  const avatarInitial = user ? (libraryHint?.[0] || "T").toUpperCase() : "?";

  return (
    <>
      <button className={`sidebar-scrim${open ? " visible" : ""}`} type="button" aria-label="Đóng menu" onClick={onClose} />
      <aside className={`sidebar${open ? " open" : ""}`}>
        <div className="sidebar-top">
          <a className="brand" href={import.meta.env.BASE_URL} aria-label="Trang Sách - thư viện">
            <span className="brand-icon"><BookOpen size={21} strokeWidth={1.8} /></span>
            <span><strong>trang sách</strong><small>THƯ VIỆN CỦA BẠN</small></span>
          </a>
          <button className="icon-button sidebar-close" type="button" onClick={onClose} aria-label="Đóng menu"><X /></button>
          <button className="button button-primary sidebar-add" type="button" onClick={onUpload}>
            <Plus size={18} /> Thêm tài liệu
          </button>
        </div>
        <nav className="sidebar-nav" aria-label="Thư viện">
          <p className="nav-label">KHÔNG GIAN CỦA BẠN</p>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              className={`nav-item${view === id && !folderId ? " active" : ""}`}
              key={id}
              type="button"
              onClick={() => onViewChange(id)}
              aria-current={view === id && !folderId ? "page" : undefined}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              <span className="nav-count">{navCounts[id]}</span>
            </button>
          ))}
          <div className="folder-section-head">
            <p className="nav-label">THƯ MỤC</p>
            <div>
              <button className="icon-button small-icon" type="button" onClick={onUploadFolder} title="Tải lên thư mục" aria-label="Tải lên thư mục"><Upload size={15} /></button>
              <button className="icon-button small-icon" type="button" onClick={onCreateFolder} title="Tạo thư mục" aria-label="Tạo thư mục"><FolderPlus size={15} /></button>
            </div>
          </div>
          <div className="folder-nav">
            {folders.map((folder) => {
              const depth = index.depthOf(folder.id);
              return (
                <button
                  className={`nav-item folder-item${folderId === folder.id ? " active" : ""}`}
                  key={folder.id}
                  type="button"
                  title={index.pathOf(folder.id)}
                  aria-current={folderId === folder.id ? "page" : undefined}
                  style={{ paddingLeft: `${11 + Math.min(depth, 4) * 13}px` }}
                  onClick={() => onFolderSelect(folder.id)}
                >
                  <Folder size={17} strokeWidth={1.8} />
                  <span>{folder.name}</span>
                  <span className="nav-count">{index.countOf(folder.id)}</span>
                </button>
              );
            })}
            {!folders.length && <p className="folder-empty">Thư mục mới sẽ hiện ở đây.</p>}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <div className={`privacy-card redis-status-card${redisConnected ? " is-connected" : ""}`}>
            <div className="redis-status-head">
              <span className="privacy-icon"><Database size={16} /></span>
              <strong>Redis & Docker API</strong>
              <button
                type="button"
                className="icon-button small-icon redis-refresh"
                onClick={checkHealth}
                disabled={checkingHealth}
                aria-label="Kiểm tra kết nối Redis"
                title="Kiểm tra kết nối Redis & cân bằng tải"
              >
                <RefreshCw size={13} className={checkingHealth ? "spin" : ""} />
              </button>
            </div>
            <p>
              {redisConnected
                ? `Đã kết nối Redis${apiHealth.instance ? ` · node ${apiHealth.instance}` : ""}${apiHealth.cachedKeys !== null ? ` · ${apiHealth.cachedKeys} key` : ""}`
                : apiHealth?.status === "degraded"
                  ? "API đang chạy nhưng chưa kết nối được Redis (6379)."
                  : "Chạy npm run start:api hoặc docker compose up để bật Redis cache."}
            </p>
            <div className="security-status-meta">
              <span>🛡️ SHA-256 Proof-of-Work · Anti-Crawl & Rate Limit</span>
              {user && (
                <span>
                  Phiên hoạt động: <strong>{Math.max(1, sessions.length)}/{maxSessions}</strong> thiết bị
                </span>
              )}
              {user && sessions.length > 1 && onRevokeOtherSessions && (
                <button
                  type="button"
                  className="revoke-sessions-btn"
                  onClick={onRevokeOtherSessions}
                  title="Đăng xuất khỏi tất cả các thiết bị khác"
                >
                  <ShieldAlert size={13} /> Thu hồi {sessions.length - 1} phiên khác
                </button>
              )}
            </div>
          </div>
          <div className="profile">
            <div className="avatar">{avatarInitial}</div>
            <div className="profile-info">
              <strong>{user ? `Thư viện #${libraryHint || "cá nhân"}` : "Chưa đăng nhập"}</strong>
              <span><i className={user ? "online-dot" : ""} />{user ? "Đã kết nối riêng tư" : "Kết nối Supabase"}</span>
            </div>
            <button className="profile-action" type="button" onClick={user ? onSignOut : onAuth}>
              {user ? "Thoát" : "Đăng nhập"}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
