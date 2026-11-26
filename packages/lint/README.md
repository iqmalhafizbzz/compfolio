# @compfolio/lint

Shared ESLint config (strictness follows each piece's `meta.json.status`).

## For projects that install Compfolio

`consumerConfig({ entryPoint?, cwd?, files? })` (`consumer.ts`) is the entry for a consumer's own files: the class rules, the motion rule and accessibility, all as errors, with no layer rules and no `meta.json` logic. `stylelint.consumer.js` is its Stylelint counterpart. They ship as the registry item `lint` (`scripts/build-registry.ts`), which writes plain `.mjs` copies of `consumer.ts`, `tailwind.ts`, `class-rules.ts`, `rules/motion.ts` and both Stylelint files to `.compfolio/library/lint/`. A file the consumer entry imports must not import anything repo-only (`scripts/`, `meta.json`, `scope.ts`); a registry test enforces it. The wiring lines are in the generated `.compfolio/README.md`.

## Why the repo root has `tailwindcss` and `tw-animate-css` devDependencies

`eslint-plugin-better-tailwindcss` loads `apps/docs/app/globals.css` and resolves every `@import` from the importing file's own folder (for example `system/tokens/primitives.css` imports `tailwindcss` and `tw-animate-css`). pnpm only installs those under `apps/docs`, so without root copies (same versions as docs) the plugin crashes with `Cannot apply unknown utility class`. Keep the versions in step with `apps/docs/package.json`.
