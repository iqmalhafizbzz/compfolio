# @compfolio/lint

Shared ESLint config (strictness follows each piece's `meta.json.status`).

## Why the repo root has `tailwindcss` and `tw-animate-css` devDependencies

`eslint-plugin-better-tailwindcss` loads `apps/docs/app/globals.css` and resolves every `@import` from the importing file's own folder (for example `system/tokens/primitives.css` imports `tailwindcss` and `tw-animate-css`). pnpm only installs those under `apps/docs`, so without root copies (same versions as docs) the plugin crashes with `Cannot apply unknown utility class`. Keep the versions in step with `apps/docs/package.json`.
