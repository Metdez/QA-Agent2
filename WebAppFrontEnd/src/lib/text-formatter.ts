import DOMPurify from "isomorphic-dompurify";
import { marked } from "marked";

export const formatText = (input: string) =>
  DOMPurify.sanitize(marked.parse(input, { breaks: true, async: false }));

export const stripMarkdown = (text: string): string =>
  text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*\*(.+?)\*\*\*/g, "$1")
    .replace(/___(.+?)___/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1")
    .replace(/^>\s+/gm, "")
    .replace(/^-{3,}$/gm, "")
    .replace(/^\*{3,}$/gm, "")
    .replace(/^[-*•]\s+/gm, "• ")
    .replace(/^\d+\.\s+/gm, "")
    .trim();
