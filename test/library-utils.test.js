import test from "node:test";
import assert from "node:assert/strict";
import {
  formatFileSize,
  getDocumentProgress,
  getFileKind,
  getFolderPath,
  getUploadErrorMessage,
  mapDocument,
} from "../src/lib/library-utils.js";

test("formatFileSize formats B, KB and MB", () => {
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(2048), "2 KB");
  assert.equal(formatFileSize(3 * 1024 * 1024), "3.0 MB");
});

test("getDocumentProgress converts each progress format to a clamped percent", () => {
  assert.equal(getDocumentProgress(null), null);
  assert.equal(getDocumentProgress({ format: "pdf", pageNumber: 2, totalPages: 4 }), 50);
  assert.equal(getDocumentProgress({ format: "epub", percentage: 0.5 }), 50);
  assert.equal(getDocumentProgress({ format: "azw3", chapterIndex: 0, totalChapters: 5 }), 20);
  assert.equal(getDocumentProgress({ format: "text", percentage: 1.4 }), 100);
  assert.equal(getDocumentProgress({ format: "text", percentage: -0.3 }), 0);
  assert.equal(getDocumentProgress({ format: "pdf", pageNumber: 1, totalPages: 0 }), null);
});

test("getFileKind classifies common types", () => {
  assert.deepEqual(getFileKind({ name: "a.pdf", type: "" }), { label: "PDF", tone: "rose" });
  assert.equal(getFileKind({ name: "b.epub", type: "" }).label, "EPUB");
  assert.equal(getFileKind({ name: "c.png", type: "image/png" }).label, "ẢNH");
  assert.equal(getFileKind({ name: "d.docx", type: "" }).label, "DOCX");
});

test("getFolderPath walks parents without infinite loops", () => {
  const folders = [
    { id: "1", name: "Root", parentId: null },
    { id: "2", name: "Child", parentId: "1" },
  ];
  assert.equal(getFolderPath(folders[1], folders), "Root / Child");
  assert.equal(getFolderPath(null, folders), "");
});

test("mapDocument maps a Supabase row", () => {
  const doc = mapDocument({
    id: "x",
    name: "Book.epub",
    content_type: "application/epub+zip",
    size_bytes: "1234",
    added_at: "2026-01-02T00:00:00Z",
    last_opened: null,
    favorite: true,
    status: "read",
    folder_id: "f",
    relative_path: "a/b.epub",
    storage_path: "u/x.epub",
    reading_progress: { format: "epub", percentage: 0.2 },
  });
  assert.equal(doc.size, 1234);
  assert.equal(doc.lastOpened, 0);
  assert.equal(doc.favorite, true);
  assert.equal(doc.folderId, "f");
  assert.deepEqual(doc.progress, { format: "epub", percentage: 0.2 });
});

test("getUploadErrorMessage maps known Supabase failures", () => {
  assert.match(getUploadErrorMessage({ message: "Bucket not found" }), /library-files/);
  assert.match(getUploadErrorMessage({ message: "row-level security" }), /Supabase từ chối/);
  assert.equal(getUploadErrorMessage({ message: "boom" }), "boom");
});
