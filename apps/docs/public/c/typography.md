# Typography

Six-role type scale with a compact step, exposed as --fs-* and --lh-* variables, plus font weights.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/typography
```

Prompt: Add the Compfolio Typography component (@compfolio/typography) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Roles

```tsx
export function Roles() {
  return (
    <div className="flex flex-col gap-6">
      {(["default", "compact"] as const).map((step) => (
        <div key={step} data-size={step === "compact" ? "compact" : undefined} className="flex flex-col gap-2">
          <code className="text-xs text-muted-foreground">{step}</code>
          {roles.map((role) => (
            <div key={role} className={typeClass(role, step)}>
              {role} {typeScale[role][step][0]}/{typeScale[role][step][1]} The quick brown fox
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
```

## Agent rules

### Typography

Status: stock

A six-role type scale: display, title, subtitle, body, caption, micro. Each role has a default step and a compact step. `typography.css` defines `--fs-<role>` and `--lh-<role>` on `:root`, and swaps them under `[data-size="compact"]`, only for fine pointers. On touch devices the default step always applies.

API:
- `typeScale`: the `[size, lineHeight]` pairs in px.
- `typeClasses` / `typeClass(role)`: the literal class string `text-(length:--fs-<role>) leading-(--lh-<role>)`. Use it, or write those two classes directly, for all component text. The optional `variant` argument does not change the result; the step is switched by `data-size="compact"` on an ancestor. Keep the strings literal (Tailwind only sees literal class names).
- `fontWeights`: `normal` 400, `semibold` 550, `bold` 700, each with the optical size to pair it with.

Rules:
- No raw `text-sm` or pixel sizes in components; pick a role.
- `typography.css` is generated from `type-scale.ts` by `pnpm build:tokens`; edit the TypeScript and rebuild.
