import { transformDocumentReferencesToTree } from "./transformDocumentReferencesToTree";

type TestItem = { path: string; size?: number };

const makeItems = (entries: { key: string; size: number }[]): TestItem[] =>
  entries.map(({ key, size }) => ({ path: key, size }));

describe("transformDocumentReferencesToTree", () => {
  describe("basic functionality", () => {
    it("should transform flat paths into a tree structure", () => {
      const items = makeItems([
        { key: "folder1/file1.txt", size: 100 },
        { key: "folder1/file2.txt", size: 200 },
        { key: "folder2/subfolder/file3.txt", size: 300 },
      ]);

      const result = transformDocumentReferencesToTree(items);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        name: "folder1",
        children: [
          {
            name: "file1.txt",
            item: { path: "folder1/file1.txt", size: 100 },
          },
          {
            name: "file2.txt",
            item: { path: "folder1/file2.txt", size: 200 },
          },
        ],
      });
      expect(result[1]).toEqual({
        name: "folder2",
        children: [
          {
            name: "subfolder",
            children: [
              {
                name: "file3.txt",
                item: { path: "folder2/subfolder/file3.txt", size: 300 },
              },
            ],
          },
        ],
      });
    });

    it("should handle empty input", () => {
      const result = transformDocumentReferencesToTree([]);
      expect(result).toEqual([]);
    });

    it("should handle single file at root", () => {
      const items: TestItem[] = [{ path: "file.txt", size: 100 }];
      const result = transformDocumentReferencesToTree(items);

      expect(result).toEqual([
        { name: "file.txt", item: { path: "file.txt", size: 100 } },
      ]);
    });

    it("should handle files with same name in different folders", () => {
      const items = makeItems([
        { key: "folder1/file.txt", size: 100 },
        { key: "folder2/file.txt", size: 200 },
      ]);

      const result = transformDocumentReferencesToTree(items);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        name: "folder1",
        children: [
          { name: "file.txt", item: { path: "folder1/file.txt", size: 100 } },
        ],
      });
      expect(result[1]).toEqual({
        name: "folder2",
        children: [
          { name: "file.txt", item: { path: "folder2/file.txt", size: 200 } },
        ],
      });
    });
  });

  describe("basePath filtering", () => {
    it("should strip the base path prefix from matching items", () => {
      // Only matching items have their prefix stripped; non-matching items are included as-is
      const items = makeItems([
        { key: "project/docs/file1.txt", size: 100 },
        { key: "project/docs/file2.txt", size: 200 },
      ]);

      const result = transformDocumentReferencesToTree(items, "project/docs/");

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        name: "file1.txt",
        item: { path: "project/docs/file1.txt", size: 100 },
      });
      expect(result[1]).toEqual({
        name: "file2.txt",
        item: { path: "project/docs/file2.txt", size: 200 },
      });
    });

    it("should normalize base path without trailing slash", () => {
      const items = makeItems([
        { key: "project/docs/file1.txt", size: 100 },
        { key: "project/docs/sub/file2.txt", size: 200 },
      ]);

      const result = transformDocumentReferencesToTree(items, "project/docs");

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        name: "file1.txt",
        item: { path: "project/docs/file1.txt", size: 100 },
      });
      expect(result[1]).toEqual({
        name: "sub",
        children: [
          {
            name: "file2.txt",
            item: { path: "project/docs/sub/file2.txt", size: 200 },
          },
        ],
      });
    });

    it("should handle empty base path (no stripping)", () => {
      const items = makeItems([
        { key: "file1.txt", size: 100 },
        { key: "folder/file2.txt", size: 200 },
      ]);

      const result = transformDocumentReferencesToTree(items, "");

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        name: "file1.txt",
        item: { path: "file1.txt", size: 100 },
      });
      expect(result[1]).toEqual({
        name: "folder",
        children: [
          { name: "file2.txt", item: { path: "folder/file2.txt", size: 200 } },
        ],
      });
    });

    it("should not strip prefix when path does not match", () => {
      const items = makeItems([{ key: "project/docs/file1.txt", size: 100 }]);

      const result = transformDocumentReferencesToTree(items, "other/");

      // No match — item is included at full path depth
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        name: "project",
        children: [
          {
            name: "docs",
            children: [
              {
                name: "file1.txt",
                item: { path: "project/docs/file1.txt", size: 100 },
              },
            ],
          },
        ],
      });
    });
  });

  describe("folder conventions (paths ending with /)", () => {
    it("should create folder nodes with empty children for keys ending with /", () => {
      const items: TestItem[] = [
        { path: "folder1/", size: 0 },
        { path: "folder2/subfolder/", size: 0 },
        { path: "folder3/file.txt", size: 100 },
      ];

      const result = transformDocumentReferencesToTree(items);

      expect(result).toHaveLength(3);

      expect(result[0]).toEqual({
        name: "folder1",
        children: [],
      });

      expect(result[1]).toEqual({
        name: "folder2",
        children: [{ name: "subfolder", children: [] }],
      });

      expect(result[2]).toEqual({
        name: "folder3",
        children: [
          { name: "file.txt", item: { path: "folder3/file.txt", size: 100 } },
        ],
      });
    });

    it("should distinguish between files and folders with the same name", () => {
      const items: TestItem[] = [
        { path: "data", size: 100 }, // file named "data"
        { path: "folder/data/", size: 0 }, // folder named "data"
      ];

      const result = transformDocumentReferencesToTree(items);

      expect(result).toHaveLength(2);

      expect(result[0]).toEqual({
        name: "data",
        item: { path: "data", size: 100 },
      });
      expect(result[0]).not.toHaveProperty("children");

      expect(result[1]).toEqual({
        name: "folder",
        children: [{ name: "data", children: [] }],
      });
    });

    it("should handle mixed empty folders and folders with content", () => {
      const items: TestItem[] = [
        { path: "empty/", size: 0 },
        { path: "has-content/file.txt", size: 100 },
        { path: "nested/empty-subfolder/", size: 0 },
        { path: "nested/filled-subfolder/file.txt", size: 200 },
      ];

      const result = transformDocumentReferencesToTree(items);

      expect(result).toHaveLength(3);

      expect(result[0]).toEqual({ name: "empty", children: [] });

      expect(result[1]).toEqual({
        name: "has-content",
        children: [
          {
            name: "file.txt",
            item: { path: "has-content/file.txt", size: 100 },
          },
        ],
      });

      expect(result[2]).toEqual({
        name: "nested",
        children: [
          { name: "empty-subfolder", children: [] },
          {
            name: "filled-subfolder",
            children: [
              {
                name: "file.txt",
                item: { path: "nested/filled-subfolder/file.txt", size: 200 },
              },
            ],
          },
        ],
      });
    });
  });

  describe("edge cases", () => {
    it("should handle deeply nested paths", () => {
      const items: TestItem[] = [{ path: "a/b/c/d/e/f/file.txt", size: 100 }];

      const result = transformDocumentReferencesToTree(items);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        name: "a",
        children: [
          {
            name: "b",
            children: [
              {
                name: "c",
                children: [
                  {
                    name: "d",
                    children: [
                      {
                        name: "e",
                        children: [
                          {
                            name: "f",
                            children: [
                              {
                                name: "file.txt",
                                item: {
                                  path: "a/b/c/d/e/f/file.txt",
                                  size: 100,
                                },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      });
    });

    it("should deduplicate nodes with the same path segment", () => {
      const items = makeItems([
        { key: "folder/file1.txt", size: 100 },
        { key: "folder/file2.txt", size: 200 },
      ]);

      const result = transformDocumentReferencesToTree(items);

      // "folder" appears only once
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        name: "folder",
        children: [
          { name: "file1.txt", item: { path: "folder/file1.txt", size: 100 } },
          { name: "file2.txt", item: { path: "folder/file2.txt", size: 200 } },
        ],
      });
    });

    it("should handle mixed root files and folders", () => {
      const items = makeItems([
        { key: "root.txt", size: 50 },
        { key: "folder1/file1.txt", size: 100 },
        { key: "folder1/file2.txt", size: 200 },
        { key: "folder2/file3.txt", size: 300 },
      ]);

      const result = transformDocumentReferencesToTree(items);

      expect(result).toHaveLength(3);
      expect(result[0]).toEqual({
        name: "root.txt",
        item: { path: "root.txt", size: 50 },
      });
      expect(result[1]).toEqual({
        name: "folder1",
        children: [
          {
            name: "file1.txt",
            item: { path: "folder1/file1.txt", size: 100 },
          },
          {
            name: "file2.txt",
            item: { path: "folder1/file2.txt", size: 200 },
          },
        ],
      });
      expect(result[2]).toEqual({
        name: "folder2",
        children: [
          { name: "file3.txt", item: { path: "folder2/file3.txt", size: 300 } },
        ],
      });
    });
  });
});
