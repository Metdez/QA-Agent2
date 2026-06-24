#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const srcDir = path.join(repoRoot, "src");
const messagesDir = path.join(srcDir, "messages");

const LOCALES = ["en", "es", "fr"];
const SOURCE_LOCALE = "en";
const TRANSLATION_FILE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx"]);
const STRICT_MODE = process.argv.includes("--strict");

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8"));

const collectObjectKeys = (obj, prefix = "", out = new Set()) => {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;

  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      out.add(next);
      collectObjectKeys(value, next, out);
    }
  }

  return out;
};

const flattenKeys = (obj, prefix = "", out = new Set()) => {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;

  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      flattenKeys(value, next, out);
    } else {
      out.add(next);
    }
  }

  return out;
};

const walkFiles = (dirPath, out = []) => {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === "messages") continue;
    if (entry.name.startsWith(".")) continue;

    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, out);
      continue;
    }

    const ext = path.extname(entry.name);
    if (TRANSLATION_FILE_EXTENSIONS.has(ext)) out.push(fullPath);
  }
  return out;
};

const addAssignment = (assignments, varName, namespace, index) => {
  const list = assignments.get(varName) || [];
  list.push({ namespace, index });
  assignments.set(varName, list);
};

const getNamespaceAssignments = (content) => {
  const assignments = new Map();

  const useTranslationsRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*useTranslations\(\s*(?:(['"`])([^'"`]+)\2)?\s*\)/g;
  for (const match of content.matchAll(useTranslationsRegex)) {
    addAssignment(assignments, match[1], match[3] || "", match.index ?? 0);
  }

  const getTranslationsObjectRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?getTranslations\(\s*\{[\s\S]*?\bnamespace\s*:\s*(['"`])([^'"`]+)\2[\s\S]*?\}\s*\)/g;
  for (const match of content.matchAll(getTranslationsObjectRegex)) {
    addAssignment(assignments, match[1], match[3] || "", match.index ?? 0);
  }

  const getTranslationsStringRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?getTranslations\(\s*(['"`])([^'"`]+)\2\s*\)/g;
  for (const match of content.matchAll(getTranslationsStringRegex)) {
    addAssignment(assignments, match[1], match[3] || "", match.index ?? 0);
  }

  const getTranslationsNoArgRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?getTranslations\(\s*\)/g;
  for (const match of content.matchAll(getTranslationsNoArgRegex)) {
    addAssignment(assignments, match[1], "", match.index ?? 0);
  }

  return assignments;
};

const resolveNamespace = (assignments, varName, callIndex) => {
  const entries = assignments.get(varName);
  if (!entries || entries.length === 0) return undefined;

  let best;
  for (const entry of entries) {
    if (entry.index <= callIndex && (!best || entry.index > best.index)) {
      best = entry;
    }
  }
  return best ? best.namespace : undefined;
};

const collectUsedKeysAndDynamicNamespaces = (
  filePath,
  knownLeafKeys,
  knownObjectKeys,
) => {
  const content = fs.readFileSync(filePath, "utf8");
  const assignments = getNamespaceAssignments(content);
  const usedKeys = [];
  const dynamicNamespaces = new Set();

  const literalCallRegex =
    /\b([A-Za-z_$][\w$]*)\s*(?:\.\s*(?:rich|markup|raw|has))?\s*\(\s*(['"`])([^'"`$]+)\2/g;
  for (const match of content.matchAll(literalCallRegex)) {
    const varName = match[1];
    const key = match[3];
    const namespace = resolveNamespace(assignments, varName, match.index ?? 0);
    if (namespace === undefined) continue;
    usedKeys.push(namespace ? `${namespace}.${key}` : key);
  }

  // dynamic: t(something), t(`foo.${bar}`), t(keyVar), ...
  const dynamicCallRegex =
    /\b([A-Za-z_$][\w$]*)\s*(?:\.\s*(?:rich|markup|raw|has))?\s*\(\s*([^'"`\s][^,\)]*)/g;
  for (const match of content.matchAll(dynamicCallRegex)) {
    const varName = match[1];
    const namespace = resolveNamespace(assignments, varName, match.index ?? 0);
    if (namespace === undefined) continue;
    dynamicNamespaces.add(namespace);
  }

  // Also count literal message keys used as constants/helpers, e.g.
  // return "chatInput.actions.placeholderGenerateTable";
  const stringLiteralRegex = /(['"`])([^'"`]+)\1/g;
  for (const match of content.matchAll(stringLiteralRegex)) {
    const literal = match[2];
    if (knownLeafKeys.has(literal)) {
      usedKeys.push(literal);
      continue;
    }
    if (knownObjectKeys.has(literal)) {
      dynamicNamespaces.add(literal);
      continue;
    }

    // Handle namespace-prefixed translators passed as function params, e.g.:
    // generateSidebarItems(..., t) where t comes from useTranslations("sidebar")
    // and then t("orgHome") is used in that file.
    // If a bare literal matches exactly one known key suffix, treat it as used.
    const suffixMatches = [];
    for (const key of knownLeafKeys) {
      const lastSegment = key.split(".").pop();
      if (lastSegment === literal) suffixMatches.push(key);
      if (suffixMatches.length > 1) break;
    }
    if (suffixMatches.length === 1) usedKeys.push(suffixMatches[0]);
  }

  return { usedKeys, dynamicNamespaces };
};

const getNamespaceForKey = (key) => {
  const idx = key.indexOf(".");
  return idx === -1 ? "" : key.slice(0, idx);
};

const main = () => {
  const localeKeys = new Map();
  const localeObjectKeys = new Map();
  for (const locale of LOCALES) {
    const filePath = path.join(messagesDir, `${locale}.json`);
    if (!fs.existsSync(filePath)) {
      console.error(
        `Missing locale file: ${path.relative(repoRoot, filePath)}`,
      );
      process.exit(1);
    }
    const json = readJson(filePath);
    localeKeys.set(locale, flattenKeys(json));
    localeObjectKeys.set(locale, collectObjectKeys(json));
  }

  const sourceLocaleKeys = localeKeys.get(SOURCE_LOCALE);
  const sourceLocaleObjectKeys = localeObjectKeys.get(SOURCE_LOCALE);
  const sourceFiles = walkFiles(srcDir);

  const usedKeys = new Set();
  const dynamicNamespaces = new Set();
  for (const file of sourceFiles) {
    const { usedKeys: fileKeys, dynamicNamespaces: fileDynamic } =
      collectUsedKeysAndDynamicNamespaces(
        file,
        sourceLocaleKeys,
        sourceLocaleObjectKeys,
      );
    for (const key of fileKeys) usedKeys.add(key);
    for (const ns of fileDynamic) dynamicNamespaces.add(ns);
  }

  // Safe mode: if a namespace is used dynamically, skip reporting unused keys there.
  const safelyCheckableKeys = [...sourceLocaleKeys].filter(
    (key) => !dynamicNamespaces.has(getNamespaceForKey(key)),
  );
  const skippedDueToDynamic =
    sourceLocaleKeys.size - safelyCheckableKeys.length;
  const unusedKeys = safelyCheckableKeys
    .filter((key) => !usedKeys.has(key))
    .sort();

  if (unusedKeys.length === 0) {
    console.log(
      `i18n unused check passed: 0 safely-detectable unused keys (checked ${safelyCheckableKeys.length} keys).`,
    );
    if (skippedDueToDynamic > 0) {
      console.log(
        `Skipped ${skippedDueToDynamic} keys due to dynamic namespace usage: ${[
          ...dynamicNamespaces,
        ]
          .sort()
          .join(", ")}`,
      );
    }
    return;
  }

  console.log(
    `i18n unused check found ${unusedKeys.length} safely-detectable unused key(s):`,
  );
  for (const key of unusedKeys) console.log(`- ${key}`);
  if (skippedDueToDynamic > 0) {
    console.log(
      `\nSkipped ${skippedDueToDynamic} keys due to dynamic namespace usage: ${[
        ...dynamicNamespaces,
      ]
        .sort()
        .join(", ")}`,
    );
  }

  if (STRICT_MODE) {
    process.exit(1);
  } else {
    console.log(
      "\nReport-only mode: no failure. Use --strict to fail CI on these keys.",
    );
  }
};

main();
