#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const srcDir = path.join(repoRoot, "src");
const messagesDir = path.join(srcDir, "messages");

const LOCALES = ["en", "es", "fr"];
const TRANSLATION_FILE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx"]);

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

  // Example: const t = useTranslations("fileManager");
  const useTranslationsRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*useTranslations\(\s*(?:(['"`])([^'"`]+)\2)?\s*\)/g;
  for (const match of content.matchAll(useTranslationsRegex)) {
    const varName = match[1];
    const namespace = match[3] || "";
    addAssignment(assignments, varName, namespace, match.index ?? 0);
  }

  // Example: const t = await getTranslations({ namespace: "fileManager" });
  const getTranslationsObjectRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?getTranslations\(\s*\{[\s\S]*?\bnamespace\s*:\s*(['"`])([^'"`]+)\2[\s\S]*?\}\s*\)/g;
  for (const match of content.matchAll(getTranslationsObjectRegex)) {
    const varName = match[1];
    const namespace = match[3] || "";
    addAssignment(assignments, varName, namespace, match.index ?? 0);
  }

  // Example: const t = await getTranslations("fileManager");
  const getTranslationsStringRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?getTranslations\(\s*(['"`])([^'"`]+)\2\s*\)/g;
  for (const match of content.matchAll(getTranslationsStringRegex)) {
    const varName = match[1];
    const namespace = match[3] || "";
    addAssignment(assignments, varName, namespace, match.index ?? 0);
  }

  // Example: const t = await getTranslations();
  const getTranslationsNoArgRegex =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?getTranslations\(\s*\)/g;
  for (const match of content.matchAll(getTranslationsNoArgRegex)) {
    const varName = match[1];
    addAssignment(assignments, varName, "", match.index ?? 0);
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

const collectUsage = (filePath) => {
  const content = fs.readFileSync(filePath, "utf8");
  const namespaces = getNamespaceAssignments(content);
  const keys = [];
  const usedNamespaces = new Set();

  for (const entries of namespaces.values()) {
    for (const entry of entries) {
      if (entry.namespace) usedNamespaces.add(entry.namespace);
    }
  }

  // Capture calls like: t("key"), t.rich("key"), t.raw("key"), etc.
  const callRegex =
    /\b([A-Za-z_$][\w$]*)\s*(?:\.\s*(?:rich|markup|raw|has))?\s*\(\s*(['"`])([^'"`$]+)\2/g;

  for (const match of content.matchAll(callRegex)) {
    const varName = match[1];
    const key = match[3];
    const namespace = resolveNamespace(namespaces, varName, match.index ?? 0);
    if (namespace === undefined) continue;

    keys.push(namespace ? `${namespace}.${key}` : key);
  }

  return { keys, usedNamespaces };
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

  const sourceFiles = walkFiles(srcDir);
  const usedKeys = new Set();
  const usedNamespaces = new Set();
  for (const file of sourceFiles) {
    const usage = collectUsage(file);
    for (const key of usage.keys) usedKeys.add(key);
    for (const namespace of usage.usedNamespaces) usedNamespaces.add(namespace);
  }

  const missingByLocale = new Map();
  const missingNamespacesByLocale = new Map();
  for (const locale of LOCALES) missingByLocale.set(locale, []);
  for (const locale of LOCALES) missingNamespacesByLocale.set(locale, []);

  for (const key of usedKeys) {
    for (const locale of LOCALES) {
      if (!localeKeys.get(locale).has(key)) {
        missingByLocale.get(locale).push(key);
      }
    }
  }

  for (const namespace of usedNamespaces) {
    for (const locale of LOCALES) {
      if (!localeObjectKeys.get(locale).has(namespace)) {
        missingNamespacesByLocale.get(locale).push(namespace);
      }
    }
  }

  const hasMissing =
    Array.from(missingByLocale.values()).some((keys) => keys.length > 0) ||
    Array.from(missingNamespacesByLocale.values()).some(
      (keys) => keys.length > 0,
    );

  if (!hasMissing) {
    console.log(
      `i18n check passed: ${usedKeys.size} used keys found across ${LOCALES.length} locales.`,
    );
    return;
  }

  console.error("i18n check failed. Missing keys detected:");
  for (const locale of LOCALES) {
    const missing = missingByLocale.get(locale);
    const missingNamespaces = missingNamespacesByLocale.get(locale);
    if (missing.length === 0 && missingNamespaces.length === 0) continue;
    const total = missing.length + missingNamespaces.length;
    console.error(`\n- ${locale}.json (${total} missing)`);
    for (const key of missing.sort()) console.error(`  - ${key}`);
    for (const ns of missingNamespaces.sort()) console.error(`  - ${ns}`);
  }
  process.exit(1);
};

main();
