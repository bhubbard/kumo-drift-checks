import fs from "node:fs";
import path from "node:path";

export const DEFAULT_CATEGORIES = [
  "rawControls",
  "hardcodedColors",
  "legacyClasses",
  "unsafeTailwindColors",
  "forbiddenImports",
];

export const DEFAULT_RAW_CONTROLS = new Set(["button", "input", "select", "textarea"]);

export const DEFAULT_FORBIDDEN_IMPORT_PATTERNS = [
  /^@mui(?:\/|$)/,
  /^@chakra-ui(?:\/|$)/,
  /^@radix-ui(?:\/|$)/,
  /^antd(?:\/|$)/,
  /^react-bootstrap(?:\/|$)/,
  /^@headlessui(?:\/|$)/,
];

export const HARDCODED_COLOR_PATTERN = /#[0-9a-fA-F]{3,8}\b/g;

export const LEGACY_CLASS_PATTERN = /\bcf-[a-z][a-z0-9-]*/g;

export const UNSAFE_TAILWIND_COLOR_PATTERN =
  /(?:^|\s)(?:bg|text|border|ring|outline|fill|stroke)-(?:\[(?:#|rgba?\(|hsla?\(|oklch\()|(?:black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-|\/|\b))/g;

export const SUGGESTIONS = {
  rawControls: {
    button: "Use Kumo `<Button>` component instead of raw `<button>`",
    input: "Use Kumo `<Input>` component instead of raw `<input>`",
    select: "Use Kumo `<Select>` component instead of raw `<select>`",
    textarea: "Use Kumo `<Textarea>` component instead of raw `<textarea>`",
  },
  legacyClasses: {
    "cf-card": "Replace with `bg-kumo-elevated border-kumo-line rounded-lg`",
    "cf-card-header": "Replace with `border-b border-kumo-hairline px-4 py-3`",
    "cf-metric-value": "Replace with `text-kumo-default font-semibold`",
  },
  general: {
    hardcodedColors: "Use Kumo semantic color tokens (`text-kumo-default`, `bg-kumo-elevated`, `text-kumo-danger`) instead of raw hex values",
    unsafeTailwindColors: "Use Kumo semantic theme tokens (`bg-kumo-tint`, `text-kumo-subtle`) instead of Tailwind raw color palette utilities",
    forbiddenImports: "Import components from `@cloudflare/kumo` instead of third-party UI libraries",
  },
};

export function loadConfigFile(rootDirectory) {
  const configNames = ["kumo-drift.config.json", ".kumodriftrc.json"];
  for (const name of configNames) {
    const p = path.resolve(rootDirectory, name);
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, "utf8"));
      } catch (err) {
        console.warn(`Warning: Failed to parse config file ${name}: ${err.message}`);
      }
    }
  }
  return {};
}
