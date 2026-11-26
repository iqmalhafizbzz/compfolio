export const REGISTRY_URL = "http://localhost:3000/r/{name}.json";

/** The one-time `components.json` entry the `@compfolio/<name>` form needs. */
export const registriesEntry = `{\n  "registries": {\n    "@compfolio": "${REGISTRY_URL}"\n  }\n}`;

/** The shadcn CLI version Compfolio's install flow is tested with (`pnpm test:consumer`); every user-facing command pins it. */
export const SHADCN_VERSION = "4.23.0";
export const shadcnCommand = (args: string) => `npx shadcn@${SHADCN_VERSION} ${args}`;

export const installCommand = (name: string) => shadcnCommand(`add @compfolio/${name}`);
export const copyPrompt = (name: string, title: string) =>
  `Add the Compfolio ${title} component (@compfolio/${name}) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "${REGISTRY_URL}" first.`;
