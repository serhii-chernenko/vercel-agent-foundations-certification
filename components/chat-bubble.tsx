"use client";

import type { UIMessage } from "ai";
import type { ReactNode } from "react";

import { Bot } from "lucide-react";

import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { cn } from "@/lib/utils";

const BUBBLE_CLASS = [
  "relative overflow-visible drop-shadow-xs before:absolute before:bottom-0 before:size-3 before:bg-inherit",
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-br-none group-[.is-user]:bg-foreground group-[.is-user]:text-background group-[.is-user]:before:-right-2 group-[.is-user]:before:[clip-path:polygon(0_0,100%_100%,0_100%)]",
  "group-[.is-assistant]:has-[table]:flex-1 group-[.is-assistant]:rounded-2xl group-[.is-assistant]:rounded-bl-none group-[.is-assistant]:bg-background group-[.is-assistant]:px-4 group-[.is-assistant]:py-3 group-[.is-assistant]:before:-left-2 group-[.is-assistant]:before:[clip-path:polygon(100%_0,100%_100%,0_100%)]",
].join(" ");

interface ChatBubbleProps {
  from: UIMessage["role"];
  isWide?: boolean;
  children: ReactNode;
}

export function ChatBubble({ from, isWide = false, children }: ChatBubbleProps) {
  const isAssistant = from === "assistant";

  return (
    <Message from={from} className={isAssistant ? "flex-row items-end gap-3" : undefined}>
      {isAssistant && (
        <div
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-foreground drop-shadow-xs"
        >
          <Bot className="size-4" />
        </div>
      )}
      <MessageContent className={cn(BUBBLE_CLASS, isWide && "flex-1")}>{children}</MessageContent>
    </Message>
  );
}

interface ActivityIndicatorProps {
  children: string;
}

export function ActivityIndicator({ children }: ActivityIndicatorProps) {
  return (
    <div role="status" className="text-muted-foreground">
      <Shimmer>{children}</Shimmer>
    </div>
  );
}

interface ChatResponseProps {
  children: string;
}

export function ChatResponse({ children }: ChatResponseProps) {
  return (
    <MessageResponse className="[&_ol]:list-outside [&_ol]:pl-5 [&_ul]:list-outside [&_ul]:pl-4">
      {children}
    </MessageResponse>
  );
}
