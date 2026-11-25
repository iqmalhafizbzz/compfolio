# Utils

Status: stock

`cn(...inputs)` joins class names with clsx and resolves Tailwind conflicts with tailwind-merge (the last class wins). Every `ui/*` component imports it as `@/lib/utils`.

Task 4 extends the tailwind-merge config here so Compfolio's own classes merge correctly. Keep the `cn` signature unchanged.
