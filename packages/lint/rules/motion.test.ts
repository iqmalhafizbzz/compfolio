import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";
import { motion } from "./motion";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const wrap = (jsx: string) => `export const A = () => (${jsx});`;
const tier = (id: string) => ({ messageId: id });

tester.run("compfolio/motion", motion, {
  valid: [
    wrap(`<m.div transition={spring.fast} />`),
    wrap(`<m.div transition={spring.slow.exit} />`),
    wrap(`<m.div transition={{ ...spring.moderate, delay: 0.05 }} />`),
    wrap(`<m.div transition={{ duration: 0 }} />`),
    wrap(`<m.div transition={open ? spring.moderate : spring.moderate.exit} />`),
    wrap(`<m.div animate={{ opacity: 1, transition: spring.fast }} />`),
    wrap(`<m.div className="ease-out transition-opacity" />`),
    wrap(`<m.div className="ease-in-out" />`),
    wrap(`<div className={cn("flex", open && "ease-out")} />`),
    wrap(`<div className={\`flex \${x}\`} />`),
    wrap(`<m.div transition={spring.fast as Transition} />`),
    wrap(`<m.div className="ease-out! transition-colors!" />`),
    `const v = { show: { opacity: 1, transition: spring.slow } };`,
    `const css = { transition: "opacity 100ms" };`,
  ],
  invalid: [
    { code: wrap(`<m.div transition={{ duration: 0.2 }} />`), errors: [tier("customTransition")] },
    { code: wrap(`<m.div transition={{ type: "tween", ease: "easeOut" }} />`), errors: [tier("customTransition"), tier("customTransition")] },
    { code: wrap(`<m.div transition={{ ...spring.fast, duration: 0.5 }} />`), errors: [tier("customTransition")] },
    { code: wrap(`<m.div transition={{ type: "spring", stiffness: 300 }} />`), errors: [tier("customTransition"), tier("customTransition")] },
    { code: wrap(`<m.div transition={open ? { duration: 0.3 } : spring.fast} />`), errors: [tier("customTransition")] },
    { code: wrap(`<m.div exit={{ opacity: 0, transition: { duration: 0.1 } }} />`), errors: [tier("customTransition")] },
    { code: `const v = { show: { opacity: 1, transition: { duration: 0.2 } } };`, errors: [tier("customTransition")] },
    { code: wrap(`<m.div transition={{ ...spring.fast, ease: "easeIn" }} />`), errors: [tier("easeIn")] },
    { code: `const t = { ease: "ease-in" };`, errors: [tier("easeIn")] },
    { code: wrap(`<div className="ease-in" />`), errors: [tier("easeInClass")] },
    { code: wrap(`<div className="flex hover:ease-in" />`), errors: [tier("easeInClass")] },
    { code: wrap(`<div className="transition-all" />`), errors: [tier("transitionAll")] },
    { code: wrap(`<div className={cn("flex", open && "transition-all duration-200")} />`), errors: [tier("transitionAll")] },
    { code: wrap(`<div className={\`transition-all flex\`} />`), errors: [tier("transitionAll")] },
    { code: wrap(`<m.div transition={{ duration: 0.2 } as Transition} />`), errors: [tier("customTransition")] },
    { code: wrap(`<m.div transition={{ duration: 0.2 } satisfies Transition} />`), errors: [tier("customTransition")] },
    { code: wrap(`<m.div transition={{ duration: 0.2 }!} />`), errors: [tier("customTransition")] },
    { code: wrap(`<m.div transition={(open ? { duration: 0.3 } : spring.fast) as Transition} />`), errors: [tier("customTransition")] },
    { code: `const v = { show: { transition: { duration: 0.2 } as Transition } };`, errors: [tier("customTransition")] },
    { code: wrap(`<div className="transition-all!" />`), errors: [tier("transitionAll")] },
    { code: wrap(`<div className="hover:ease-in!" />`), errors: [tier("easeInClass")] },
    { code: `const b = cva("transition-all ease-in", { variants: {} });`, errors: [tier("transitionAll"), tier("easeInClass")] },
  ],
});
