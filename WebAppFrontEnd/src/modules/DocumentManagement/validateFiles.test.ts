import { getValidationStatus, validateFiles } from "./validateFiles";

const createMockFile = (name: string, size = 1024): File => {
  const blob =
    size > 10 * 1024 * 1024
      ? new Blob([new ArrayBuffer(size)])
      : new Blob(["a".repeat(size)]);
  return new File([blob], name, {
    type: "application/octet-stream",
  });
};

describe("validateFiles", () => {
  it("should separate files into rejected and filesToUpload", () => {
    const files = [
      createMockFile("document.pdf"), // to upload
      createMockFile("image.jpg"), // to upload
      createMockFile("~$shadow.docx"), // rejected (shadow file)
      createMockFile(".DS_Store"), // rejected (hidden file)
      createMockFile("script.js"), // to upload (compatibility checked by backend)
      createMockFile("spreadsheet.xlsx"), // to upload
      createMockFile("huge.pdf", 150 * 1024 * 1024), // to upload (size checked by backend)
    ];

    const result = validateFiles(files);

    expect(result.filesToUpload).toHaveLength(5);
    expect(result.filesToUpload.map((f) => f.name)).toEqual([
      "document.pdf",
      "image.jpg",
      "script.js",
      "spreadsheet.xlsx",
      "huge.pdf",
    ]);

    expect(result.rejectedFiles).toHaveLength(2);
    expect(result.rejectedFiles.map((f) => f.file.name)).toEqual([
      "~$shadow.docx",
      ".DS_Store",
    ]);
  });
});

describe("getValidationStatus", () => {
  it("should return undefined for valid files", () => {
    expect(getValidationStatus(createMockFile("document.pdf"))).toBeUndefined();
    expect(getValidationStatus(createMockFile("image.jpg"))).toBeUndefined();
    expect(
      getValidationStatus(createMockFile("spreadsheet.xlsx")),
    ).toBeUndefined();
  });

  it("should return undefined for unsupported extensions (compatibility is backend-determined)", () => {
    expect(getValidationStatus(createMockFile("script.js"))).toBeUndefined();
  });

  it("should return undefined for large files (size limit is backend-determined)", () => {
    expect(
      getValidationStatus(createMockFile("huge.pdf", 150 * 1024 * 1024)),
    ).toBeUndefined();
  });

  it("should return rejected status for shadow files", () => {
    const status = getValidationStatus(createMockFile("~$document.docx"));
    expect(status).toEqual({ type: "rejected", reason: "shadowFile" });
  });

  it("should return rejected status for hidden files", () => {
    const status = getValidationStatus(createMockFile(".DS_Store"));
    expect(status).toEqual({ type: "rejected", reason: "hiddenFile" });
  });
});
