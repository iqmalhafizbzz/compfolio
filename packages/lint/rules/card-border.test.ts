import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";
import { cardBorder } from "./card-border";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

const withCard = (jsx: string) => `import { Card, CardHeader } from "@/ui/card/card";\nexport const A = () => (${jsx});`;
const err = { messageId: "doubleEdge" };

tester.run("compfolio/card-border", cardBorder, {
  valid: [
    withCard(`<Card className="p-4" />`),
    withCard(`<Card className="border-0" />`),
    withCard(`<Card className="border-none ring-0" />`),
    withCard(`<Card className={cn("flex", open && "gap-(--gap)")} />`),
    withCard(`<Card className="ring-offset-2 ring-ring border-spacing-2" />`),
    withCard(`<Card className="border-transparent" />`),
    withCard(`<Card className="border-t-0 border-x-0 border-[0px]" />`),
    withCard(`<Card className="focus-visible:ring-1 hover:ring-2 data-[state=open]:ring-1 aria-invalid:ring-1" />`),
    withCard(`<CardHeader className="border-b" />`),
    // not a Card, no card hook: borders are fine
    withCard(`<div className="border border-border" />`),
    `export const A = () => <Card className="border" />;`, // a Card that is not the card piece's
    `import { Card } from "./other";\nexport const A = () => <Card className="border" />;`,
    `export const A = () => <div className="cn-card p-4" />;`,
  ],
  invalid: [
    { code: withCard(`<Card className="border" />`), errors: [err] },
    { code: withCard(`<Card className="border-2 border-border" />`), errors: [err, err] },
    { code: withCard(`<Card className="border-t" />`), errors: [err] },
    { code: withCard(`<Card className="ring-1 ring-border" />`), errors: [err] },
    { code: withCard(`<Card className="ring-[3px]" />`), errors: [err] },
    { code: withCard(`<Card className="hover:border" />`), errors: [err] },
    { code: withCard(`<Card className={cn("flex", open && "border")} />`), errors: [err] },
    { code: withCard(`<Card className={\`flex border-border\`} />`), errors: [err] },
    { code: `import { Card as Panel } from "@/components/ui/card";\nexport const A = () => <Panel className="border" />;`, errors: [err] },
    { code: `export const A = () => <div className="cn-card border" />;`, errors: [err] },
    { code: `export const A = () => <div className={cn("cn-card", "ring-1")} />;`, errors: [err] },
  ],
});
