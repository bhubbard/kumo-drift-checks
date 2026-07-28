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
  NON_THEMEABLE_COLOR_PATTERN,
  KUMO_COMPONENT_SCHEMAS,
  SUGGESTIONS,
} from "./rules.js";

export function listSourceFiles(directory, ignorePatterns = []) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (ignorePatterns.some((pattern) => entryPath.includes(pattern))) return [];
    if (entry.isDirectory()) return listSourceFiles(entryPath, ignorePatterns);
    return /\.(?:ts|tsx)$/.test(entry.name) && !/\.test\.(?:ts|tsx)$/.test(entry.name)
      ? [entryPath]
      : [];
  });
}

export function emptyCounts() {
  return Object.fromEntries(DEFAULT_CATEGORIES.map((category) => [category, 0]));
}

function countMatches(value, pattern) {
  return [...value.matchAll(pattern)];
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
  const violations = [];
  let totalJsxElements = 0;
  let rawControlCount = 0;

  function addViolation(category, node, matchText, suggestion = null) {
    counts[category] += 1;
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    violations.push({
      category,
      line: line + 1,
      column: character + 1,
      snippet: matchText.trim(),
      suggestion: suggestion || SUGGESTIONS.general[category] || null,
    });
  }

  function inspectTextNode(node, text) {
    for (const match of countMatches(text, HARDCODED_COLOR_PATTERN)) {
      addViolation("hardcodedColors", node, match[0]);
    }
    for (const match of countMatches(text, LEGACY_CLASS_PATTERN)) {
      const cls = match[0];
      const suggestion = SUGGESTIONS.legacyClasses[cls] || SUGGESTIONS.general.legacyClasses;
      addViolation("legacyClasses", node, cls, suggestion);
    }
    for (const match of countMatches(text, UNSAFE_TAILWIND_COLOR_PATTERN)) {
      addViolation("unsafeTailwindColors", node, match[0]);
    }
    for (const match of countMatches(text, NON_THEMEABLE_COLOR_PATTERN)) {
      addViolation("nonThemeableColors", node, match[0]);
    }
  }

  function inspectJsxAttributes(componentName, attributes, openingNode) {
    const schema = KUMO_COMPONENT_SCHEMAS[componentName];
    if (!schema) return;

    for (const attr of attributes) {
      if (ts.isJsxAttribute(attr) && attr.name && ts.isIdentifier(attr.name)) {
        const attrName = attr.name.text;

        if (attrName === "variant" && schema.validVariants && attr.initializer && ts.isStringLiteral(attr.initializer)) {
          const val = attr.initializer.text;
          if (!schema.validVariants.has(val)) {
            addViolation(
              "invalidKumoProps",
              attr,
              `<${componentName} variant="${val}">`,
              `Invalid variant '${val}' for Kumo <${componentName}>. Allowed: ${[...schema.validVariants].join(", ")}`,
            );
          }
        }

        if (attrName === "size" && schema.validSizes && attr.initializer && ts.isStringLiteral(attr.initializer)) {
          const val = attr.initializer.text;
          if (!schema.validSizes.has(val)) {
            addViolation(
              "invalidKumoProps",
              attr,
              `<${componentName} size="${val}">`,
              `Invalid size '${val}' for Kumo <${componentName}>. Allowed: ${[...schema.validSizes].join(", ")}`,
            );
          }
        }
      }
    }
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      if (DEFAULT_FORBIDDEN_IMPORT_PATTERNS.some((pattern) => pattern.test(node.moduleSpecifier.text))) {
        addViolation(
          "forbiddenImports",
          node,
          node.getText(sourceFile),
          `Remove non-Kumo UI library import '${node.moduleSpecifier.text}'`,
        );
      }
    }

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      totalJsxElements += 1;
      const tagName = node.tagName;
      if (ts.isIdentifier(tagName)) {
        const tagStr = tagName.text;
        if (DEFAULT_RAW_CONTROLS.has(tagStr)) {
          rawControlCount += 1;
          const suggestion = SUGGESTIONS.rawControls[tagStr] || SUGGESTIONS.general.rawControls;
          addViolation("rawControls", node, `<${tagStr}>`, suggestion);
        } else if (KUMO_COMPONENT_SCHEMAS[tagStr]) {
          inspectJsxAttributes(tagStr, node.attributes.properties, node);
        }
      }
    }

    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      inspectTextNode(node, node.text);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return { counts, violations, totalJsxElements, rawControlCount };
}

export function scanDirectory(sourceDirectory, rootDirectory, ignorePatterns = []) {
  const files = listSourceFiles(sourceDirectory, ignorePatterns);
  const results = {};
  let globalTotalJsx = 0;
  let globalRawControls = 0;

  for (const filePath of files.sort()) {
    const relPath = path.relative(rootDirectory, filePath).split(path.sep).join("/");
    const { counts, violations, totalJsxElements, rawControlCount } = scanFile(filePath);
    globalTotalJsx += totalJsxElements;
    globalRawControls += rawControlCount;

    if (DEFAULT_CATEGORIES.some((cat) => counts[cat] > 0)) {
      results[relPath] = { counts, violations, totalJsxElements, rawControlCount };
    }
  }

  const kumoScore = globalTotalJsx > 0
    ? (((globalTotalJsx - globalRawControls) / globalTotalJsx) * 100).toFixed(1)
    : "100.0";

  return { results, stats: { totalJsxElements: globalTotalJsx, rawControlCount: globalRawControls, kumoScore } };
}
