import type { PropDoc } from "./generated/props";

/** Props the Playground can drive: string-literal unions (Select), booleans (Switch) and strings (Input). */
export const controllable = (p: PropDoc) => p.options !== null || p.type === "boolean" || p.type === "string";
