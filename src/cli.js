import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { scanDirectory, emptyCounts } from "./scanner.js";
import { autoFixDirectory } from "./fixer.js";
import { DEFAULT_CATEGORIES, loadConfigFile } from "./rules.js";

function parseArgs(args) {
  const flags = {
    update: false,
    fix: false,
    help: false,
    verbose: false,
    strict: false,
    staged: false,
    githubActions: false,
    format: "text",
    output: null,
    src: "src",
    baseline: "scripts/kumo-drift-baseline.json",
    cwd: process.cwd(),
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--update" || arg === "-u") {
      flags.update = true;
    } else if (arg === "--fix") {
      flags.fix = true;
    } else if (arg === "--help" || arg === "-h") {
      flags.help = true;
    } else if (arg === "--verbose" || arg === "-v") {
      flags.verbose = true;
    } else if (arg === "--strict") {
      flags.strict = true;
    } else if (arg === "--staged") {
      flags.staged = true;
    } else if (arg === "--github-actions" || arg === "--gh-annotations") {
      flags.githubActions = true;
    } else if (arg === "--format" || arg === "-f") {
      flags.format = args[++i] || "text";
    } else if (arg === "--output" || arg === "-o") {
      flags.output = args[++i];
    } else if (arg === "--src" || arg === "-s") {
      flags.src = args[++i];
    } else if (arg === "--baseline" || arg === "-b") {
      flags.baseline = args[++i];
    } else if (arg.startsWith("--src=")) {
      flags.src = arg.split("=")[1];
    } else if (arg.startsWith("--baseline=")) {
      flags.baseline = arg.split("=")[1];
    } else if (arg.startsWith("--format=")) {
      flags.format = arg.split("=")[1];
    }
  }

  return flags;
}

function showHelp() {
  console.log(`
kumo-drift-check — Kumo UI design system compliance & drift linter

Usage:
  npx kumo-drift-check [options]

Options:
  --fix                 Automatically fix raw controls and legacy cf-* classes in place
  -u, --update          Update/overwrite baseline JSON file with current scan results
  -v, --verbose         Print detailed line numbers, code snippets, and fix suggestions
  --strict              Fail if any violation exists, ignoring the baseline file
  --staged              Scan only Git staged files (ideal for pre-commit hooks)
  --github-actions      Format output as GitHub Actions inline workflow annotations
  -f, --format <fmt>    Output format: "text" (default), "json", or "markdown"
  -o, --output <file>   Write report output to specified file path
  -s, --src <dir>       Relative path to source directory (default: "src")
  -b, --baseline <f>    Path to baseline JSON file (default: "scripts/kumo-drift-baseline.json")
  -h, --help            Show this help message

Config Files:
  Automatically loads configuration from 'kumo-drift.config.json' or '.kumodriftrc.json' if present.
`);
}

function getStagedFiles(cwd) {
  try {
    const output = execSync("git diff --cached --name-only --diff-filter=ACMR", { cwd, encoding: "utf8" });
    return output.split("\n").filter((f) => f.trim().length > 0 && /\.(?:ts|tsx)$/.test(f));
  } catch {
    return null;
  }
}

function generateMarkdownReport(results, regressions, baseline, stats) {
  let md = `# Kumo UI Compliance & Drift Audit Report\n\n`;
  md += `Audit timestamp: \`${new Date().toISOString()}\`\n\n`;

  let totalViolations = 0;
  for (const item of Object.values(results)) {
    for (const count of Object.values(item.counts)) totalViolations += count;
  }

  md += `## Summary\n\n`;
  md += `- **Kumo Adoption Score**: **${stats.kumoScore}%**\n`;
  md += `- **Total JSX Elements**: ${stats.totalJsxElements}\n`;
  md += `- **Files Flagged**: ${Object.keys(results).length}\n`;
  md += `- **Total Violations**: ${totalViolations}\n`;
  md += `- **Status**: ${regressions.length > 0 ? "❌ **Failed (Regressions Detected)**" : "✅ **Passed**"}\n\n`;

  if (regressions.length > 0) {
    md += `### Regressions\n\n`;
    for (const reg of regressions) {
      md += `- ❌ ${reg}\n`;
    }
    md += `\n`;
  }

  md += `## Breakdown by File\n\n`;
  md += `| File | Raw Controls | Hardcoded Colors | Legacy Classes | Unsafe Tailwind Colors | Forbidden Imports | Non-Themeable Colors | Invalid Props | Total |\n`;
  md += `| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n`;

  for (const [file, item] of Object.entries(results)) {
    const c = item.counts;
    const fileTotal = Object.values(c).reduce((a, b) => a + b, 0);
    md += `| \`${file}\` | ${c.rawControls} | ${c.hardcodedColors} | ${c.legacyClasses} | ${c.unsafeTailwindColors} | ${c.forbiddenImports} | ${c.nonThemeableColors || 0} | ${c.invalidKumoProps || 0} | **${fileTotal}** |\n`;
  }

  return md;
}

export function run(args = process.argv.slice(2)) {
  const flags = parseArgs(args);

  if (flags.help) {
    showHelp();
    process.exit(0);
  }

  const rootDirectory = flags.cwd;
  const config = loadConfigFile(rootDirectory);

  const srcDir = config.src || flags.src;
  const baselinePath = path.resolve(rootDirectory, config.baseline || flags.baseline);
  const sourceDirectory = path.resolve(rootDirectory, srcDir);
  const ignorePatterns = config.ignorePatterns || [];

  if (!fs.existsSync(sourceDirectory)) {
    console.error(`Source directory not found: ${sourceDirectory}`);
    process.exit(1);
  }

  let { results: scanResults, stats } = scanDirectory(sourceDirectory, rootDirectory, ignorePatterns);

  if (flags.fix) {
    const count = autoFixDirectory(scanResults, rootDirectory);
    console.log(`✨ Auto-fixed Kumo UI issues across ${count} files.`);
    const reScan = scanDirectory(sourceDirectory, rootDirectory, ignorePatterns);
    scanResults = reScan.results;
    stats = reScan.stats;
  }

  if (flags.staged) {
    const stagedFiles = getStagedFiles(rootDirectory);
    if (stagedFiles && stagedFiles.length > 0) {
      const stagedSet = new Set(stagedFiles.map((f) => f.split(path.sep).join("/")));
      scanResults = Object.fromEntries(
        Object.entries(scanResults).filter(([file]) => stagedSet.has(file)),
      );
    }
  }

  const countsOnly = Object.fromEntries(
    Object.entries(scanResults).map(([f, data]) => [f, data.counts]),
  );

  if (flags.update) {
    const dir = path.dirname(baselinePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(baselinePath, `${JSON.stringify(countsOnly, null, 2)}\n`);
    console.log(`Updated Kumo drift baseline: ${path.relative(rootDirectory, baselinePath)}`);
    process.exit(0);
  }

  let baseline = {};
  if (!flags.strict) {
    if (!fs.existsSync(baselinePath)) {
      console.error(
        `Kumo drift baseline is missing (${path.relative(rootDirectory, baselinePath)}). Run with --update to create it or --strict to enforce 0 violations.`,
      );
      process.exit(1);
    }
    baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
  }

  const regressions = [];
  for (const [filePath, data] of Object.entries(scanResults)) {
    const allowed = flags.strict ? emptyCounts() : (baseline[filePath] ?? emptyCounts());
    for (const category of DEFAULT_CATEGORIES) {
      if (data.counts[category] > (allowed[category] ?? 0)) {
        regressions.push(
          `${filePath}: ${category} increased from ${allowed[category] ?? 0} to ${data.counts[category]}`,
        );
      }
    }
  }

  if (flags.githubActions) {
    for (const [filePath, data] of Object.entries(scanResults)) {
      for (const v of data.violations) {
        const msg = `${v.category}: '${v.snippet}'. ${v.suggestion || ""}`;
        console.log(`::error file=${filePath},line=${v.line},col=${v.column}::${msg}`);
      }
    }
  }

  if (flags.format === "json") {
    const reportJson = JSON.stringify(
      {
        summary: {
          kumoScore: `${stats.kumoScore}%`,
          totalJsxElements: stats.totalJsxElements,
          flaggedFiles: Object.keys(scanResults).length,
          regressionsCount: regressions.length,
          status: regressions.length > 0 ? "failed" : "passed",
        },
        regressions,
        scanResults,
      },
      null,
      2,
    );
    if (flags.output) fs.writeFileSync(flags.output, reportJson);
    else console.log(reportJson);
    process.exit(regressions.length > 0 ? 1 : 0);
  }

  if (flags.format === "markdown") {
    const mdReport = generateMarkdownReport(scanResults, regressions, baseline, stats);
    if (flags.output) fs.writeFileSync(flags.output, mdReport);
    else console.log(mdReport);
    process.exit(regressions.length > 0 ? 1 : 0);
  }

  if (flags.verbose || (regressions.length > 0 && !flags.githubActions)) {
    console.log("\n🔍 --- Kumo UI Drift Violations & Details ---");
    for (const [filePath, data] of Object.entries(scanResults)) {
      if (data.violations.length > 0) {
        console.log(`\n📄 ${filePath}:`);
        for (const v of data.violations) {
          console.log(`   └─ [L${v.line}:${v.column}] ${v.category}: '${v.snippet}'`);
          if (v.suggestion) {
            console.log(`      💡 Suggestion: ${v.suggestion}`);
          }
        }
      }
    }
  }

  if (regressions.length > 0) {
    console.error("\n❌ Kumo UI drift detected:\n");
    for (const regression of regressions) console.error(`  - ${regression}`);
    console.error(
      "\nUse Kumo primitives/semantic tokens, or intentionally refresh the baseline with `npx kumo-drift-check --update` after review.",
    );
    process.exit(1);
  }

  const debtReduced = Object.entries(baseline).some(([filePath, allowed]) => {
    const currentCounts = countsOnly[filePath] ?? emptyCounts();
    return DEFAULT_CATEGORIES.some((category) => currentCounts[category] < (allowed[category] ?? 0));
  });

  console.log(
    debtReduced
      ? `✅ Kumo drift check passed [Kumo Adoption Score: ${stats.kumoScore}%] (existing debt was reduced; refresh baseline when intentional).`
      : `✅ Kumo drift check passed [Kumo Adoption Score: ${stats.kumoScore}%].`,
  );
}
