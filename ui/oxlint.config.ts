import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["typescript", "react", "jsx-a11y"],
  categories: { correctness: "error", suspicious: "error" },
  ignorePatterns: ["dist/**"],
  settings: { "jsx-a11y": { attributes: { for: ["for"] } } },
  rules: {
    "jsx-a11y/prefer-tag-over-role": "off",
    "react/react-in-jsx-scope": "off",
    "react/no-unknown-property": "off",
  },
});
