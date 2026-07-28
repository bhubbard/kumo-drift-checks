# kumo-drift-check

Automated CLI tool and AST linter for enforcing **Kumo UI** design system compliance and preventing design drift in React/TypeScript codebases.

## Features

- 🚫 **Raw HTML Form Controls**: Detects unwrapped native `<button>`, `<input>`, `<select>`, `<textarea>` elements.
- 🎨 **Hardcoded Colors**: Flags inline hex codes (e.g., `#ff6b6b`, `#333`).
- 🏷️ **Legacy CSS Classes**: Catches legacy `cf-*` class patterns.
- 💅 **Unsafe Tailwind Utilities**: Identifies arbitrary or hardcoded Tailwind color utility classes (`bg-red-500`, `text-[#...]`).
- 📦 **Forbidden Library Imports**: Blocks accidental usage of third-party component libraries (`@mui`, `@chakra-ui`, `@radix-ui`, `antd`, etc.).
- 📊 **Baseline Regression Tracking**: Keeps track of baseline counts so existing legacy debt is tolerated while blocking any new regressions in CI.

## Usage

### Run via npx / npm script

Add to your `package.json`:

```json
{
  "scripts": {
    "lint:kumo": "kumo-drift-check",
    "lint:kumo:update": "kumo-drift-check --update"
  }
}
```

### CLI Options

| Flag | Description | Default |
| --- | --- | --- |
| `-u`, `--update` | Update/overwrite the baseline JSON file with current scan results | `false` |
| `-s`, `--src <dir>` | Relative path to source directory | `"src"` |
| `-b`, `--baseline <file>` | Path to baseline JSON file | `"scripts/kumo-drift-baseline.json"` |
| `-h`, `--help` | Display help message | |

### Local Development / Linking

To use across local repositories:

```bash
cd /path/to/kumo-drift-check
npm link

# In your target project (e.g. kumo-mockups or calljacob-platform):
npm link kumo-drift-check
```
