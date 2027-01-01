// Vite+ is only the linter here. The games are built by Rspeedy (lynx.config.mjs).
import { defineConfig } from "vite-plus";

export default defineConfig({
  // The code is not formatter-managed; these options mirror the existing style.
  fmt: { semi: true, singleQuote: false, printWidth: 100 },
  lint: {
    ignorePatterns: ["dist/**", "desktop/**", "output/**"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
});
