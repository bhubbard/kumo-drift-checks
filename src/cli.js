import fs from "node:fs";
import path from "node:path";
import { scanDirectory, emptyCounts } from "./scanner.js";
import { DEFAULT_CATEGORIES } from "./rules.js";

function parseArgs(args) {
  const flags = {
    update: false,
    help: false,
    src: "src",
    baseline: "scripts/kumo-drift-baseline.json",
    cwd: process.cwd(),
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--update" || arg === "-u") {
      flags.update = true;
    } else if (arg === "--help" || arg === "-h") {
      flags.help = true;
    } else if (arg === "--src" || arg === "-s") {
      flags.src = args[++i];
    } else if (arg === "--baseline" || arg === "-b") {
      flags.baseline = args[++i];
    } else if (arg.startsWith("--src=")) {
      flags.src = arg.split("=")[1];
    } else if (arg.startsWith("--baseline=")) {
      flags.baseline = arg.split("=")[1];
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
  -u, --update        Update/overwrite the baseline file with current scan results
  -s, --src <dir>     Relative path to source directory (default: "src")
  -b, --baseline <file> Path to baseline JSON file (default: "scripts/kumo-drift-baseline.json")
  -h, --help          Show this help message

Examples:
  npx kumo-drift-check
  npx kumo-drift-check --update
  npx kumo-drift-check --src apps/dashboard/src --baseline .kumo-drift-baseline.json
`);
}

export function run(args = process.argv.slice(2)) {
  const flags = parseArgs(args);

  if (flags.help) {
    showHelp();
    process.exit(0);
  }

  const rootDirectory = flags.cwd;
  const sourceDirectory = path.resolve(rootDirectory, flags.src);
  const baselinePath = path.resolve(rootDirectory, flags.baseline);

  if (!fs.existsSync(sourceDirectory)) {
    console.error(`Source directory not found: ${sourceDirectory}`);
    process.exit(1);
  }

  const current = scanDirectory(sourceDirectory, rootDirectory);

  if (flags.update) {
    const dir = path.dirname(baselinePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
    console.log(`Updated Kumo drift baseline: ${path.relative(rootDirectory, baselinePath)}`);
    process.exit(0);
  }

  if (!fs.existsSync(baselinePath)) {
    console.error(
      `Kumo drift baseline is missing (${path.relative(rootDirectory, baselinePath)}). Run with --update to create it.`,
    );
    process.exit(1);
  }

  const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
  const regressions = [];

  for (const [filePath, counts] of Object.entries(current)) {
    const allowed = baseline[filePath] ?? emptyCounts();
    for (const category of DEFAULT_CATEGORIES) {
      if (counts[category] > (allowed[category] ?? 0)) {
        regressions.push(
          `${filePath}: ${category} increased from ${allowed[category] ?? 0} to ${counts[category]}`,
        );
      }
    }
  }

  if (regressions.length > 0) {
    console.error("Kumo UI drift detected:\n");
    for (const regression of regressions) console.error(`  - ${regression}`);
    console.error(
      "\nUse Kumo primitives/semantic tokens, or intentionally refresh the baseline with `npx kumo-drift-check --update` after review.",
    );
    process.exit(1);
  }

  const debtReduced = Object.entries(baseline).some(([filePath, allowed]) => {
    const counts = current[filePath] ?? emptyCounts();
    return DEFAULT_CATEGORIES.some((category) => counts[category] < (allowed[category] ?? 0));
  });

  console.log(
    debtReduced
      ? "Kumo drift check passed (existing debt was reduced; refresh the baseline when the change is intentional)."
      : "Kumo drift check passed.",
  );
}
