const CITATION_ANCHOR_CLASS = "citation-anchor";

export function getCitationAnchorClass() {
  return CITATION_ANCHOR_CLASS;
}

function normalizeIndex(numStr: string): number {
  try {
    const n = parseInt(numStr.trim(), 10);
    if (!Number.isFinite(n)) return 1;
    return Math.max(1, Math.min(999, n));
  } catch {
    return 1;
  }
}

/** Visible brackets as entities so citation regexes never match inside generated &lt;a&gt; tags */
const citationLabel = (n: number) => `&#91;${n}&#93;`;

const buildAnchor = (n: number) =>
  `<a href="#" class="${CITATION_ANCHOR_CLASS}" data-citation-index="${n}" title="Source ${n}">${citationLabel(n)}</a>`;

/**
 * Parse a string inside brackets and replace any "citations" with anchors.
 * We support:
 * - Plain numbers: "1", "23"
 * - With keywords: "source 1", "ref 2", "#3" (case-insensitive)
 * - Lists: "1, 2, 3" or "Source 1, Source 2"
 * - Ranges: "3-5" or "3–5"  (we render as [3]–[5])
 *
 * We preserve separators (commas, spaces, dashes).
 */
function transformBracketContent(content: string): string {
  if (!/\d/.test(content)) return content;

  const tokens = content.split(/(\s*[;,]\s*|\s+–\s+|\s*–\s*|\s*-\s*)/);

  const keyword = /\b(?:source|ref|reference|citation|src|#)\b/i;
  const num = /(\d{1,3})/;
  const sectionPattern = /\b\d+(\.\d+)+\b/; // Matches section-like patterns (e.g., 19.2.12.1)

  const out: string[] = [];

  for (let t of tokens) {
    if (/^\s*[;,]\s*$/.test(t) || /^\s*[–-]\s*$/.test(t)) {
      out.push(t);
      continue;
    }

    // Skip section-like patterns
    if (sectionPattern.test(t)) {
      out.push(t);
      continue;
    }

    const rangeMatch = t.match(
      /^\s*(?:\b(?:source|ref|reference|citation|src|#)\b\s*)?(\d{1,3})\s*[–-]\s*(\d{1,3})\s*$/i,
    );
    if (rangeMatch) {
      const a = normalizeIndex(rangeMatch[1]);
      const b = normalizeIndex(rangeMatch[2]);
      out.push(`${buildAnchor(a)}–${buildAnchor(b)}`);
      continue;
    }

    const singleMatch = t.match(
      new RegExp(`^\\s*(?:${keyword.source}\\s*)?${num.source}\\s*$`, "i"),
    );
    if (singleMatch) {
      const n = normalizeIndex(singleMatch[1]);
      out.push(buildAnchor(n));
      continue;
    }

    t = t.replace(
      new RegExp(`(?:${keyword.source}\\s*)?${num.source}`, "gi"),
      (_m, nStr) => {
        const n = normalizeIndex(nStr);
        return buildAnchor(n);
      },
    );

    out.push(t);
  }

  return out.join("");
}

export function linkifyCitations(html: string): string {
  if (!html || html.includes('data-citations-processed="true"')) return html;

  // Strip tags so bracket patterns inside real HTML attributes are not parsed as citations.
  const TAG_TOKEN_PREFIX = "__CITE_HTML_TAG_";
  const tagBlocks: string[] = [];
  let out = html.replace(/<[^>]+>/g, (m) => {
    tagBlocks.push(m);
    return `${TAG_TOKEN_PREFIX}${tagBlocks.length - 1}__`;
  });

  // 1) "[...]": transform content inside brackets
  out = out.replace(/\[([^\]]+)\]/g, (_m, inner) => {
    const transformed = transformBracketContent(inner);
    if (/^<a\b[^>]*>(?:&#91;\d+&#93;|\[\d+\])<\/a>$/.test(transformed))
      return transformed;
    // Lists / ranges already emit HTML; do not wrap in another `[...]` (would re-trigger this regex).
    if (/<a\b/i.test(transformed)) return transformed;
    return `[${transformed}]`;
  });

  // 2) "Keyword [N]": turn into [N]
  out = out.replace(
    /\b(?:source|ref|reference|citation|src|#)\s*\[\s*(\d{1,3})\s*\]/gi,
    (_m, n) => buildAnchor(normalizeIndex(n)),
  );

  // 3) Leading-only "[N": turn into [N]
  out = out.replace(/(?<!\[)(?<![-\d.])(\d{1,3})(?!\.\d)\s*\]/g, (_m, n) =>
    buildAnchor(normalizeIndex(n)),
  );

  // Trailing-only "N]": turn into [N]
  out = out.replace(/(?<!\[)(?<![-\d.])(\d{1,3})(?!\.\d)\s*\]/g, (_m, n) =>
    buildAnchor(normalizeIndex(n)),
  );

  for (let i = 0; i < tagBlocks.length; i++) {
    out = out.replace(`${TAG_TOKEN_PREFIX}${i}__`, tagBlocks[i]);
  }

  // Mark as processed to avoid double-linking later
  return out.includes('data-citations-processed="true"')
    ? out
    : `<span data-citations-processed="true">${out}</span>`;
}
