import data from "./registry.json";
import { SOURCES } from "./sources.generated";

export type RegistryItem = {
  name: string;
  title: string;
  description: string;
  dependencies: string[];
  tags: string[];
  isNew?: boolean;
};

export const REGISTRY = data.items as RegistryItem[];
export const getItem = (name: string) => REGISTRY.find((i) => i.name === name);
export const sourceOf = (name: string) => SOURCES[name] ?? "";
export const exportNameOf = (name: string) => sourceOf(name).match(/export function (\w+)/)?.[1] ?? name;

export const installCommand = (origin: string, name: string) => `npx shadcn@latest add ${origin}/r/${name}.json`;

/** Markdown an AI coding agent can follow to add the component. */
export function agentDocs(item: RegistryItem, origin: string) {
  const target = `components/ui/${item.name}.tsx`;
  const exp = exportNameOf(item.name);
  return `# ${item.title}

${item.description}

## Install

\`\`\`bash
${installCommand(origin, item.name)}
\`\`\`

Or create \`${target}\` with the source below and install its dependencies:

\`\`\`bash
npm install ${item.dependencies.join(" ")}
\`\`\`

Requires React 18+ and Tailwind CSS. Dark mode uses Tailwind's \`dark:\` variant.

## Usage

\`\`\`tsx
import { ${exp} } from "@/components/ui/${item.name}";

export default function Example() {
  return <${exp} />;
}
\`\`\`

## Source (${target})

\`\`\`tsx
${sourceOf(item.name)}\`\`\`
`;
}
