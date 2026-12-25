# AGENTS.md

Back office of Tallyno (Vue 3). What it does, setup, environment and layout:
[README.md](README.md). Design reasoning and security rules:
[docs/ADMIN_DESIGN.md](docs/ADMIN_DESIGN.md).

## Commands

- `pnpm dev`: dev server
- `pnpm build`: typecheck (`vue-tsc -b`) and production build
- `pnpm lint:fix`: ESLint with fixes
- `pnpm test`: unit tests (Vitest)

## Rules

- Run `pnpm lint:fix` after a code change, and `pnpm build` for any
  non-trivial change (not just UI text).
- A change to core logic (`src/lib/`, `src/utils/`, `src/composables/`,
  `src/services/`, `src/router/`, `src/stores/`) adds or adjusts its tests in
  `__tests__/` next to the code, then runs `pnpm test`.
- The API owns the role matrix: the front only checks permission keys
  (`src/constants/permissions.ts`), and a page declares `meta.requires` in its
  `<route>` block.
- UI copy in French, code and comments in English.

## Stack

Vue 3, TypeScript, Vite, shadcn-vue (reka-ui), Tailwind CSS 4, Pinia,
vue-router (file based), TanStack Query, TanStack Form with Zod, ofetch,
Firebase web SDK (phone sign-in only), Vitest.
