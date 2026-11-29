/**
 * Build a lookup structure for folders once per render instead of repeatedly
 * walking parent chains (O(folders × depth) on every search keystroke).
 */
export function buildFolderIndex(folders = [], documents = []) {
  const byId = new Map();
  const children = new Map();
  const paths = new Map();
  const depths = new Map();
  const documentCounts = new Map();

  for (const folder of folders) {
    if (!folder?.id) continue;
    byId.set(folder.id, folder);
    const parentKey = folder.parentId ?? null;
    const siblings = children.get(parentKey);
    if (siblings) siblings.push(folder);
    else children.set(parentKey, [folder]);
  }

  const resolving = new Set();
  function resolve(folder) {
    if (!folder?.id) return "";
    const cached = paths.get(folder.id);
    if (cached !== undefined) return cached;
    if (resolving.has(folder.id)) return folder.name || "";
    resolving.add(folder.id);
    const parent = folder.parentId != null ? byId.get(folder.parentId) : null;
    const parentPath = parent ? resolve(parent) : "";
    const path = parentPath ? `${parentPath} / ${folder.name}` : folder.name || "";
    paths.set(folder.id, path);
    depths.set(folder.id, parent ? (depths.get(parent.id) ?? 0) + 1 : 0);
    resolving.delete(folder.id);
    return path;
  }

  for (const folder of folders) resolve(folder);

  for (const document of documents) {
    const folderId = document?.folderId;
    if (!folderId) continue;
    documentCounts.set(folderId, (documentCounts.get(folderId) || 0) + 1);
  }

  return {
    byId,
    children,
    paths,
    depths,
    documentCounts,
    pathOf: (folderId) => paths.get(folderId) || "",
    depthOf: (folderId) => depths.get(folderId) || 0,
    countOf: (folderId) => documentCounts.get(folderId) || 0,
    nameOf: (folderId) => byId.get(folderId)?.name || "",
  };
}

export const EMPTY_FOLDER_INDEX = buildFolderIndex();
