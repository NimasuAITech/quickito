module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  parserOptions: {
    project: true,
  },
  plugins: ["@typescript-eslint", "import"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended-type-checked",
    "plugin:@typescript-eslint/stylistic-type-checked",
  ],
  rules: {
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    "@typescript-eslint/consistent-type-imports": [
      "warn",
      { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    "@typescript-eslint/no-misused-promises": [
      "error",
      { checksVoidReturn: { attributes: false } },
    ],
    // Prevent db usage outside withTenant() — this lint rule enforces tenant isolation
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["@nimasu/db/client"],
            importNamePattern: "^db$",
            message:
              "Import 'db' directly is forbidden. Use withTenant() wrapper or use the 'tx' argument inside withTenant.",
          },
        ],
      },
    ],
  },
  ignorePatterns: ["**/.next/**", "**/dist/**", "**/node_modules/**"],
};

