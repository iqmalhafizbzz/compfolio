export const REGISTRY_URL = "http://localhost:3000/r/{name}.json";

/** The one-time `components.json` entry the `@compfolio/<name>` form needs. */
export const registriesEntry = `{\n  "registries": {\n    "@compfolio": "${REGISTRY_URL}"\n  }\n}`;

export const installCommand = (name: string) => `npx shadcn@latest add @compfolio/${name}`;
export const copyPrompt = (name: string, title: string) =>
  `Add the Compfolio ${title} component (@compfolio/${name}) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "${REGISTRY_URL}" first.`;
