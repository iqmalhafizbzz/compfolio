export const installCommand = (name: string) => `npx shadcn@latest add @compfolio/${name}`;
export const copyPrompt = (name: string, title: string) =>
  `Add the Compfolio ${title} component (@compfolio/${name}) to this project and follow its agent rules.`;
