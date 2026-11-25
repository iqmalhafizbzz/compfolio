# Utils

Status: stock

`cn(...inputs)` joins class names with clsx and resolves Tailwind conflicts with tailwind-merge (the last class wins). Every `ui/*` component imports it as `@/lib/utils`.

Its tailwind-merge config will be extended so the type-scale classes merge correctly. Keep the `cn` signature unchanged.

Rule: build every `className` with `cn()` so a caller's classes override the defaults predictably instead of fighting them.
