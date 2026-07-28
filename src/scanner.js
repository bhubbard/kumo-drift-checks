import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_RAW_CONTROLS,
  DEFAULT_FORBIDDEN_IMPORT_PATTERNS,
  HARDCODED_COLOR_PATTERN,
  LEGACY_CLASS_PATTERN,
  UNSAFE_TAILWIND_COLOR_PATTERN,
} from "./rules.js";

export function listSourceFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listSourceFiles(entryPath);
    return /\.(?:ts|tsx)$/.test(entry.name) && !/\.test\.(?:ts|tsx)$/.test(entry.name)
      ? [entryPath]
      : [];
  });
}

export function emptyCounts() {
  return Object.fromEntries(DEFAULT_CATEGORIES.map((category) => [category, 0]));
}

function countMatches(value, pattern) {
  return [...value.matchAll(pattern)].length;
}

export function scanFile(filePath) {
  const sourceText = fs.readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const counts = emptyCounts();

  function inspectText(value) {
    counts.hardcodedColors += countMatches(value, HARDCODED_COLOR_PATTERN);
    counts.legacyClasses += countMatches(value, LEGACY_CLASS_PATTERN);
    counts.unsafeTailwindColors += countMatches(value, UNSAFE_TAILWIND_COLOR_PATTERN);
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      if (DEFAULT_FORBIDDEN_IMPORT_PATTERNS.some((pattern) => pattern.test(node.moduleSpecifier.text))) {
        counts.forbiddenImports += 1;
      }
    }

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tagName = node.tagName;
      if (ts.isIdentifier(tagName) && DEFAULT_RAW_CONTROLS.has(tagName.text)) {
        counts.rawControls += 1;
      }
    }

    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      inspectText(node.text);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return counts;
}

export function scanDirectory(sourceDirectory, rootDirectory) {
  const files = listSourceFiles(sourceDirectory);
  return Object.fromEntries(
    files
      .sort()
      .map((filePath) => [
        path.relative(rootDirectory, filePath).split(path.sep).join("/"),
        scanFile(filePath),
      ])
      .filter(([, counts]) => DEFAULT_CATEGORIES.some((category) => counts[category] > 0)),
  );
}
