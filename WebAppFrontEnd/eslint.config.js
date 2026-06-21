import { plugin as tanstackQueryPlugin } from "@tanstack/eslint-plugin-query";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/** @type {import("eslint").Linter.Config[]} */
const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  ...tanstackQueryPlugin.configs["flat/recommended"],
  {
    rules: {
      "@typescript-eslint/no-non-null-assertion": "warn",
      eqeqeq: ["error", "smart"],
      "react/self-closing-comp": "warn",
      "react/jsx-curly-brace-presence": "warn",
      "object-shorthand": "warn",
      "no-shadow": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
      "no-useless-rename": "warn",
      "prefer-const": "warn",
      "@typescript-eslint/consistent-type-assertions": [
        "warn",
        { assertionStyle: "never" },
      ],
    },
  },
  {
    // external source code
    ignores: ["src/components/document-preview/pdf-viewer/**"],
  },
  {
    // Plain JS scripts use CommonJS require() — exempt from TS import rules
    files: ["scripts/**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
];

export default config;
