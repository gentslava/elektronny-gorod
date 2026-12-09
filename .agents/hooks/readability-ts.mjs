// Measure TypeScript readability with ESLint for check-readability.py.
//
// Usage: node readability-ts.mjs <frontend-dir> <root> <relative.ts>...
// ESLint and typescript-eslint resolve from <frontend-dir>/node_modules, the
// files are read from <root>. Every rule runs with max 0, so each function and
// file reports its score; the caller applies the limits. Prints a JSON list of
// {metric, path, symbol, line, score}.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const [frontend, root, ...files] = process.argv.slice(2).map((arg, i) => (i < 2 ? resolve(arg) : arg));
const require = createRequire(join(frontend, "package.json"));
const { ESLint } = require("eslint");
const tseslint = require("typescript-eslint");

const lines = { max: 0, skipBlankLines: true, skipComments: true };
const eslint = new ESLint({
  cwd: root,
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ["**/*.ts"],
      languageOptions: { parser: tseslint.parser },
      // The measured file must not switch the measurement off: inline
      // `eslint-disable` and `/* eslint */` comments are ignored, and so are
      // the reports about them.
      linterOptions: {
        noInlineConfig: true,
        reportUnusedDisableDirectives: "off",
        reportUnusedInlineConfigs: "off",
      },
      rules: {
        complexity: ["error", { max: 0 }],
        "max-lines": ["error", lines],
        "max-lines-per-function": ["error", lines],
      },
    },
  ],
});

const PATTERNS = {
  complexity: ["ts-complexity", /^(.+) has a complexity of (\d+)\. Maximum allowed is 0\.$/],
  "max-lines": ["ts-file-lines", /^()File has too many lines \((\d+)\)\. Maximum allowed is 0\.$/],
  "max-lines-per-function": ["ts-function-lines", /^(.+) has too many lines \((\d+)\)\. Maximum allowed is 0\.$/],
};

const findings = [];
for (const path of files) {
  const source = readFileSync(join(root, path), "utf8");
  const [result] = await eslint.lintText(source, { filePath: join(root, path) });
  for (const message of result.messages) {
    if (message.ruleId === null && message.severity === 1 && message.message.includes("noInlineConfig")) {
      continue;
    }
    const [metric, pattern] = PATTERNS[message.ruleId] ?? [];
    const match = pattern?.exec(message.message);
    if (!match) {
      throw new Error(`unexpected ESLint message in ${path}:${message.line}: ${message.message}`);
    }
    findings.push({ metric, path, symbol: match[1], line: message.line, score: Number(match[2]) });
  }
}
process.stdout.write(JSON.stringify(findings));
