import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Architecture boundaries (02 FS02, FS04, FS07; 01 CODE06). A module's repository is private to that
 * module: other code reaches data through the module's service. Shared UI components receive data as
 * props and never import server-only infrastructure, so it cannot leak into client bundles.
 */
const repositoryIsPrivate = {
  group: ["@/modules/*/repository", "@/modules/*/repository.*"],
  message: "A module's repository is private. Call that module's service instead (02 FS01, FS02).",
};
const serverInfrastructure = {
  group: [
    "@/lib/db",
    "@/lib/auth",
    "@/lib/env",
    "@/lib/logger",
    "@/lib/http",
    "@/generated/prisma/*",
    "@/integrations/*",
  ],
  message: "Shared components stay presentation-only. Load data in a server page or service and pass props (02 FS04).",
};

// Pages live under a locale prefix (10 SEO08); next/link would drop it.
const localeLinks = [
  { name: "next/link", message: "Use Link from @/i18n/navigation so the URL keeps its /en, /si or /ta prefix." },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { paths: localeLinks, patterns: [repositoryIsPrivate] }],
      "import/no-cycle": ["error", { ignoreExternal: true }], // 02 FS07
    },
  },
  {
    // 01 CODE03: a long function is a review cue, not an error. 01 CODE09: no debug output in app code.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.ts"],
    rules: {
      "max-lines-per-function": ["warn", { max: 40, skipBlankLines: true, skipComments: true }],
      "no-console": "error",
    },
  },
  {
    // Operator CLI output and the development mail transport print to the console on purpose.
    files: ["src/jobs/**/*.ts", "src/integrations/mail/index.ts"],
    rules: { "no-console": "off" },
  },
  {
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { paths: localeLinks, patterns: [repositoryIsPrivate, serverInfrastructure] }],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}"],
    ignores: ["src/app/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: localeLinks,
          patterns: [
            repositoryIsPrivate,
            {
              group: ["@/generated/prisma/*"],
              message: "Pages call module services; Prisma stays in repositories (01 CODE06).",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
