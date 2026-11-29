import test from "node:test";
import assert from "node:assert/strict";
import { buildFolderIndex } from "../src/lib/folder-index.js";

test("resolves nested folder paths", () => {
  const folders = [
    { id: "a", name: "Alpha", parentId: null },
    { id: "b", name: "Beta", parentId: "a" },
    { id: "c", name: "Gamma", parentId: "b" },
  ];
  const index = buildFolderIndex(folders);
  assert.equal(index.pathOf("c"), "Alpha / Beta / Gamma");
  assert.equal(index.depthOf("c"), 2);
  assert.equal(index.nameOf("a"), "Alpha");
});

test("counts documents per folder", () => {
  const folders = [{ id: "a", name: "Alpha", parentId: null }];
  const documents = [
    { id: "1", folderId: "a" },
    { id: "2", folderId: "a" },
    { id: "3", folderId: null },
  ];
  const index = buildFolderIndex(folders, documents);
  assert.equal(index.countOf("a"), 2);
  assert.equal(index.countOf("missing"), 0);
});

test("is safe with cyclic parent references", () => {
  const folders = [
    { id: "a", name: "A", parentId: "b" },
    { id: "b", name: "B", parentId: "a" },
  ];
  const index = buildFolderIndex(folders);
  assert.equal(typeof index.pathOf("a"), "string");
  assert.equal(typeof index.depthOf("a"), "number");
});
