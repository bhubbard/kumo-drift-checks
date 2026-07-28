import fs from "node:fs";

export function autoFixFile(filePath) {
  let content = fs.readFileSync(filePath, "utf8");
  let modified = false;

  const rawControlReplacements = [
    { from: /<button(\s|>)/g, to: "<Button$1" },
    { from: /<\/button>/g, to: "</Button>" },
    { from: /<input(\s|\/>|>)/g, to: "<Input$1" },
    { from: /<\/input>/g, to: "</Input>" },
    { from: /<textarea(\s|\/>|>)/g, to: "<Textarea$1" },
    { from: /<\/textarea>/g, to: "</Textarea>" },
  ];

  const legacyClassReplacements = [
    { from: /\bcf-card-header\b/g, to: "border-b border-kumo-hairline px-4 py-3" },
    { from: /\bcf-card-body\b/g, to: "p-4" },
    { from: /\bcf-card\b/g, to: "bg-kumo-elevated border-kumo-line rounded-lg" },
    { from: /\bcf-metric-value\b/g, to: "text-kumo-default font-semibold" },
  ];

  for (const { from, to } of [...rawControlReplacements, ...legacyClassReplacements]) {
    if (from.test(content)) {
      content = content.replace(from, to);
      modified = true;
    }
  }

  // Ensure Kumo imports if raw controls were converted
  if (modified && /<(?:Button|Input|Select|Textarea)\b/.test(content)) {
    const kumoComponents = [];
    if (/<Button\b/.test(content)) kumoComponents.push("Button");
    if (/<Input\b/.test(content)) kumoComponents.push("Input");
    if (/<Select\b/.test(content)) kumoComponents.push("Select");
    if (/<Textarea\b/.test(content)) kumoComponents.push("Textarea");

    const kumoImportRegex = /import\s+{[^}]*}\s+from\s+["']@cloudflare\/kumo["'];?/;
    if (kumoImportRegex.test(content)) {
      content = content.replace(/import\s+{([^}]*)}\s+from\s+["']@cloudflare\/kumo["'];?/, (match, group) => {
        const existing = group.split(",").map((s) => s.trim());
        const merged = Array.from(new Set([...existing, ...kumoComponents])).filter(Boolean).join(", ");
        return `import { ${merged} } from "@cloudflare/kumo";`;
      });
    } else {
      content = `import { ${kumoComponents.join(", ")} } from "@cloudflare/kumo";\n` + content;
    }
  }

  if (modified) {
    fs.writeFileSync(filePath, content, "utf8");
  }

  return modified;
}

export function autoFixDirectory(scanResults, rootDirectory) {
  let fixedFilesCount = 0;
  for (const relPath of Object.keys(scanResults)) {
    const fullPath = `${rootDirectory}/${relPath}`;
    if (fs.existsSync(fullPath)) {
      if (autoFixFile(fullPath)) {
        fixedFilesCount += 1;
      }
    }
  }
  return fixedFilesCount;
}
