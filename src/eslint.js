import {
  DEFAULT_RAW_CONTROLS,
  DEFAULT_FORBIDDEN_IMPORT_PATTERNS,
  HARDCODED_COLOR_PATTERN,
  LEGACY_CLASS_PATTERN,
  UNSAFE_TAILWIND_COLOR_PATTERN,
  NON_THEMEABLE_COLOR_PATTERN,
  SUGGESTIONS,
} from "./rules.js";

export const noDriftRule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Enforce Kumo UI design system compliance and prevent styling drift",
      category: "Best Practices",
      recommended: true,
    },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        const val = node.source.value;
        if (typeof val === "string" && DEFAULT_FORBIDDEN_IMPORT_PATTERNS.some((p) => p.test(val))) {
          context.report({
            node,
            message: `Forbidden UI import '${val}'. Use Kumo UI components from @cloudflare/kumo instead.`,
          });
        }
      },
      JSXOpeningElement(node) {
        if (node.name && node.name.type === "JSXIdentifier") {
          const tagName = node.name.name;
          if (DEFAULT_RAW_CONTROLS.has(tagName)) {
            const suggestion = SUGGESTIONS.rawControls[tagName] || SUGGESTIONS.general.rawControls;
            context.report({
              node,
              message: `Raw control <${tagName}> detected. ${suggestion}`,
            });
          }
        }
      },
      Literal(node) {
        if (typeof node.value === "string") {
          const val = node.value;

          if (HARDCODED_COLOR_PATTERN.test(val)) {
            context.report({
              node,
              message: `Hardcoded hex color in string literal. ${SUGGESTIONS.general.hardcodedColors}`,
            });
          }

          if (LEGACY_CLASS_PATTERN.test(val)) {
            context.report({
              node,
              message: `Legacy cf-* class detected. Migrate to Kumo semantic tokens.`,
            });
          }

          if (UNSAFE_TAILWIND_COLOR_PATTERN.test(val)) {
            context.report({
              node,
              message: `Raw Tailwind color utility class used instead of Kumo semantic tokens.`,
            });
          }

          if (NON_THEMEABLE_COLOR_PATTERN.test(val)) {
            context.report({
              node,
              message: `Hardcoded color utility '${val}' breaks in dark mode. ${SUGGESTIONS.general.nonThemeableColors}`,
            });
          }
        }
      },
    };
  },
};

export const plugin = {
  rules: {
    "no-drift": noDriftRule,
  },
  configs: {
    recommended: {
      plugins: ["kumo-drift"],
      rules: {
        "kumo-drift/no-drift": "error",
      },
    },
  },
};

export default plugin;
