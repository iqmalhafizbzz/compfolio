import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Type-scale tokens: `--fs-<role>` is a font size and `--lh-<role>` a line height.
// Without this, an unlabelled `text-(--fs-body)` is treated as a colour and
// would wrongly conflict with `text-primary`.
const isFontSizeVar = (value: string) => /^\(--fs-[\w-]+\)$/.test(value) || /^\(length:--[\w-]+\)$/.test(value)
const isLineHeightVar = (value: string) => /^\(--lh-[\w-]+\)$/.test(value)

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: [isFontSizeVar] }],
      leading: [{ leading: [isLineHeightVar] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
