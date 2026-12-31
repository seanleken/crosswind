import nextVitals from "eslint-config-next/core-web-vitals";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const clock = "The domain package is pure: pass the time in as an argument.";
const io = "The domain package is pure: no I/O, no environment, no globals.";
const random = "The domain package is pure: use the seeded generator passed in.";

export default defineConfig([
  globalIgnores(["**/.next/**", "**/next-env.d.ts", "**/test-results/**", "**/playwright-report/**"]),
  {
    files: ["packages/web/**/*.{ts,tsx}"],
    extends: [nextVitals],
    settings: { next: { rootDir: "packages/web" } },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
  {
    files: ["packages/domain/src/**/*.ts"],
    rules: {
      // An allow list: anything that is not Luxon or a file in this package is refused.
      "no-restricted-imports": [
        "error",
        { patterns: [{ regex: "^(?!luxon$|\\./|\\.\\./(?!\\.\\./))", message: io }] },
      ],
      "no-restricted-globals": [
        "error",
        { name: "Date", message: clock },
        { name: "performance", message: clock },
        ...["globalThis", "process", "fetch", "require", "setTimeout", "setInterval"].map((name) => ({
          name,
          message: io,
        })),
        { name: "crypto", message: random },
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: random },
        { object: "DateTime", property: "now", message: clock },
        { object: "DateTime", property: "local", message: clock },
        { object: "DateTime", property: "utc", message: clock },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression", message: io },
        {
          selector: "ImportDeclaration[source.value='luxon'] ImportSpecifier[imported.name='Settings']",
          message: clock,
        },
      ],
    },
  },
]);
