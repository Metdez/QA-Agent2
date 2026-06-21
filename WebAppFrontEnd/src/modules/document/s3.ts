export { getFileKey, getPreprocessedPdfKey };

const getFileKey = (fileId: string) => {
  return fileId;
};

const getPreprocessedPdfKey = (fileId: string): string =>
  `preprocessed/${fileId}.pdf`;
