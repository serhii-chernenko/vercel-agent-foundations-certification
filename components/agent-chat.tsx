"use client";

/**
 * Welcome! This is the chat panel you will edit for the workshop!
 *
 * During the workshop you'll connect it to a real agent: swap the
 * local `useState` for `useChat` from the AI SDK, point the form
 * at `sendMessage`, and render each message's `parts` inside
 * `<ConversationContent>`.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/chat-agent
 */

import type { ReactNode } from "react";

import type { PromptInputMessage } from "@/components/ai-elements/prompt-input";
import type { ShoppingAgentUIMessage } from "@/lib/agent";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Bot, RefreshCcw, RotateCcw } from "lucide-react";
import { useState } from "react";

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

const BUBBLE_CLASS = [
  "relative overflow-visible drop-shadow-xs before:absolute before:bottom-0 before:size-3 before:bg-inherit",
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-br-none group-[.is-user]:before:-right-2 group-[.is-user]:before:[clip-path:polygon(0_0,100%_100%,0_100%)]",
  "group-[.is-assistant]:rounded-2xl group-[.is-assistant]:rounded-bl-none group-[.is-assistant]:bg-background group-[.is-assistant]:px-4 group-[.is-assistant]:py-3 group-[.is-assistant]:before:-left-2 group-[.is-assistant]:before:[clip-path:polygon(100%_0,100%_100%,0_100%)]",
].join(" ");

interface ChatBubbleProps {
  from: ShoppingAgentUIMessage["role"];
  children: ReactNode;
}

function ChatBubble({ from, children }: ChatBubbleProps) {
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
      <MessageContent className={BUBBLE_CLASS}>{children}</MessageContent>
    </Message>
  );
}

function hasText(message: ShoppingAgentUIMessage | undefined) {
  return (
    message?.parts.some((part) => {
      return part.type === "text" && part.text.length > 0;
    }) ?? false
  );
}

export function AgentChat() {
  const [input, setInput] = useState("");
  const [isStopped, setIsStopped] = useState(false);
  const { messages, sendMessage, status, stop, error, regenerate } =
    useChat<ShoppingAgentUIMessage>({
      transport: new DefaultChatTransport({ api: "/api/chat" }),
    });

  const lastMessage = messages.at(-1);
  const isBusy = status === "submitted" || status === "streaming";
  const isAwaitingFirstChunk = isBusy && (lastMessage?.role === "user" || !hasText(lastMessage));
  const canRegenerate = isStopped && !isBusy && !input.trim();

  const handleStop = () => {
    stop();
    setIsStopped(true);
  };

  const handleRegenerate = () => {
    setIsStopped(false);
    regenerate();
  };

  const handleSubmit = (message: PromptInputMessage) => {
    const text = message.text.trim();

    if (!text || isBusy) {
      return;
    }

    setIsStopped(false);
    sendMessage({ text });
    setInput("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1">
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState
              title="How can I help?"
              description="Ask me to find products, explain an item, or start a return."
            />
          ) : (
            messages
              .filter((message) => {
                return message.role === "user" || hasText(message);
              })
              .map((message) => {
                return (
                  <ChatBubble key={message.id} from={message.role}>
                    {message.parts.map((part, index) => {
                      return part.type === "text" ? (
                        <MessageResponse
                          key={`${message.id}-${index}`}
                          className="[&_ol]:list-outside [&_ol]:pl-5 [&_ul]:list-outside [&_ul]:pl-4"
                        >
                          {part.text}
                        </MessageResponse>
                      ) : null;
                    })}
                  </ChatBubble>
                );
              })
          )}
          {isAwaitingFirstChunk && (
            <ChatBubble from="assistant">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Spinner />
                <Shimmer>Thinking…</Shimmer>
              </div>
            </ChatBubble>
          )}

          {error && !isBusy && (
            <ChatBubble from="assistant">
              <div role="alert" className="flex flex-col items-start gap-3">
                <p>Sorry, something went wrong while answering. Please try again.</p>
                <Button variant="outline" size="sm" onClick={handleRegenerate}>
                  <RotateCcw />
                  Try again
                </Button>
              </div>
            </ChatBubble>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t p-3">
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => {
                return setInput(e.currentTarget.value);
              }}
              placeholder="Ask the agent"
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
            {canRegenerate ? (
              <PromptInputSubmit type="button" aria-label="Regenerate" onClick={handleRegenerate}>
                <RefreshCcw className="size-4" />
              </PromptInputSubmit>
            ) : (
              <PromptInputSubmit
                status={status}
                onStop={handleStop}
                disabled={!isBusy && !input.trim()}
              />
            )}
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
