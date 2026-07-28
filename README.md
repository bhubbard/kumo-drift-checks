# kumo-drift-check

Automated CLI tool, ESLint plugin, and AST linter for enforcing **Kumo UI** design system compliance, prop validation, dark mode compatibility, and preventing design drift in React/TypeScript codebases.

## Features

- 🚫 **Raw HTML Form Controls**: Detects unwrapped native `<button>`, `<input>`, `<select>`, `<textarea>` elements.
- 🎨 **Hardcoded Colors**: Flags inline hex codes (e.g., `#ff6b6b`, `#333`).
- 🏷️ **Legacy CSS Classes**: Catches legacy `cf-*` class patterns.
- 💅 **Unsafe Tailwind Utilities**: Identifies arbitrary or hardcoded Tailwind color utility classes (`bg-red-500`, `text-[#...]`).
- 🌙 **Dark Mode Compatibility**: Flags hardcoded non-themeable colors (`bg-white`, `text-black`) that break when toggling dark mode.
- 📐 **Component Prop Validation**: Validates variant/size props passed to Kumo components (`Button`, `Badge`, `Text`) against the official Kumo UI component specification.
- 🪄 **Automated Auto-Fix (`--fix`)**: Automatically refactors raw controls to Kumo components, replaces legacy `cf-*` classes, and injects required imports.
- 🧩 **ESLint Plugin**: Includes `eslint-plugin-kumo-drift` for real-time IDE linting.
- 🐙 **GitHub Actions Integration**: Output GitHub Actions inline PR error annotations with `--github-actions`.
- ⚡ **Git Staged Mode**: Scan only staged files with `--staged` for fast pre-commit hooks.
- 📊 **Baseline Regression Tracking**: Keeps track of baseline counts so existing legacy debt is tolerated while blocking new regressions.

## Usage

### Run via CLI

```bash
# Standard check
npx kumo-drift-check

# Auto-fix raw controls & legacy classes
npx kumo-drift-check --fix

# Print detailed line-by-line violation snippets & fix suggestions
npx kumo-drift-check --verbose

# Update the baseline JSON
npx kumo-drift-check --update

# Scan only Git staged files (pre-commit)
npx kumo-drift-check --staged

# Generate GitHub Actions inline annotations
npx kumo-drift-check --github-actions

# Generate Markdown audit report for PRs
npx kumo-drift-check --format markdown --output kumo-audit.md
```

### ESLint Integration (`eslint.config.js` / `.eslintrc.js`)

You can use the built-in ESLint rules directly:

```js
import { eslintPlugin } from "kumo-drift-check";

export default [
  {
    plugins: {
      "kumo-drift": eslintPlugin,
    },
    rules: {
      "kumo-drift/no-drift": "error",
    },
  },
];
```

### Project Configuration (`kumo-drift.config.json`)

Create `kumo-drift.config.json` in your repository root:

```json
{
  "src": "src",
  "baseline": "scripts/kumo-drift-baseline.json",
  "ignorePatterns": ["vendor", "build"]
}
```
