import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Existing type debt: ~150 `any`s, mostly untyped Supabase rows in client pages.
      // Kept visible as warnings so new code can be linted in CI; tighten back to
      // "error" once the pages use the generated database types.
      "@typescript-eslint/no-explicit-any": "warn",
      // Flags the load-on-mount pattern (`useEffect(() => { loadData() }, [])`) used
      // across the dashboard. The proper fix is moving those fetches to React Query
      // (already a dependency); until then, surface it as a warning.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
