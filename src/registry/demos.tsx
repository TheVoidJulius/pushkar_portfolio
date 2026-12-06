"use client";

import type { ComponentType } from "react";
import { CopyCommand } from "./ui/copy-command";
import { EmojiReactions } from "./ui/emoji-reactions";
import { PressButton } from "./ui/press-button";
import { SinkingTodo } from "./ui/sinking-todo";
import { StackRolodex } from "./ui/stack-rolodex";
import { UsageCard } from "./ui/usage-card";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The live demo shown for each registry item. */
export const DEMOS: Record<string, ComponentType> = {
  "press-button": () => <PressButton onPress={() => wait(1200)} />,
  "copy-command": () => <CopyCommand command="npx shadcn@latest add button" className="w-full max-w-md" />,
  "emoji-reactions": () => <EmojiReactions storageKey="demo-reactions" />,
  "usage-card": () => <UsageCard />,
  "sinking-todo": () => <SinkingTodo />,
  "stack-rolodex": () => <StackRolodex />,
};

export function Demo({ name }: { name: string }) {
  const D = DEMOS[name];
  return D ? <D /> : null;
}
