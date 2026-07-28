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
