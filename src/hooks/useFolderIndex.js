import { useMemo } from "react";
import { buildFolderIndex } from "../lib/folder-index";

export function useFolderIndex(folders, documents) {
  return useMemo(() => buildFolderIndex(folders, documents), [folders, documents]);
}
