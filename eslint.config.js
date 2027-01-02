// With no build step, a syntax error or stale reference in the viewer only
// surfaces when that code path runs in a browser; linting every file is the
// safety net.
import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "node_modules/",
      ".claude/",
      "tools/*",
      "!tools/levelpages.js",
      "!tools/objects.js",
      "!tools/pixels.js",
      "!tools/prose.js",
      "!tools/stated.js",
      "!tools/styles/",
      "!tools/trees.js",
      "!tools/walkers.js",
    ],
  },
  js.configs.recommended,
  {
    files: ["public/js/**/*.js", "eslint.config.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: globals.browser,
    },
  },
  {
    files: [
      "tools/levelpages.js",
      "tools/objects.js",
      "tools/prose.js",
      "tools/stated.js",
      "tools/walkers.js",
    ],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: globals.node,
    },
  },
  {
    // the pixel and style proofs and the two-tree server under them: Node scripts whose
    // page.evaluate bodies run in the browser
    files: ["tools/pixels.js", "tools/styles/*.js", "tools/trees.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    files: ["public/sw.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "script",
      globals: globals.serviceworker,
    },
  },
  {
    files: ["tests/**/*.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: globals.node,
    },
  },
  {
    // Playwright specs: Node test files whose page.evaluate bodies run in the browser
    files: ["tests/browser/**/*.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
