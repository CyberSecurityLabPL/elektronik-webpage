import { defineConfig, globalIgnores } from "eslint/config"
import nextCoreWebVitals from "eslint-config-next/core-web-vitals"
import nextTypescript from "eslint-config-next/typescript"

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // The Strapi responses are not typed yet (see copyTypes.js).
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // Tailwind loads this CommonJS file through `@config` in globals.css.
    files: ["tailwind.config.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  globalIgnores([".next/**", "node_modules/**", "copyTypes.js"]),
])
