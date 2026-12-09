"use client";

/**
 * Welcome! This is the chat panel you will edit for the workshop!
 *
 * During the workshop you'll connect it to a real agent: swap the
 * local `useState` for `useChat` from the AI SDK, point the form
 * at `sendMessage`, and render each message's `parts` inside
 * `<ConversationContent>`.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/admin-chat-agent
 */

import type { PromptInputMessage } from "@/components/ai-elements/prompt-input";
import type { AdminAgentUIMessage } from "@/lib/agent";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { RotateCcw } from "lucide-react";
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
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { Button } from "@/components/ui/button";

const SUGGESTIONS = [
  "Show me low-stock items",
  "What were yesterday's top sellers?",
  "Summarize this week's revenue",
];

const adminChatTransport = new DefaultChatTransport<AdminAgentUIMessage>({
  api: "/api/admin/chat",
});

interface AdminMessageProps {
  message: AdminAgentUIMessage;
}

function AdminMessage({ message }: AdminMessageProps) {
  const text = message.parts
    .map((part) => {
      return part.type === "text" ? part.text : "";
    })
    .join("");

  if (!text) {
    return null;
  }

  return (
    <Message from={message.role}>
      <MessageContent>
        {message.role === "assistant" ? <MessageResponse>{text}</MessageResponse> : text}
      </MessageContent>
    </Message>
  );
}

export function AdminAgentChat() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, stop, error, regenerate } = useChat<AdminAgentUIMessage>({
    transport: adminChatTransport,
  });

  const isBusy = status === "submitted" || status === "streaming";
  const lastMessage = messages.at(-1);
  const isThinking =
    isBusy &&
    (lastMessage?.role === "user" ||
      !lastMessage?.parts.some((part) => {
        return part.type === "text" && part.text.length > 0;
      }));

  const send = (text: string) => {
    if (!text || isBusy) {
      return;
    }

    sendMessage({ text });
    setInput("");
  };

  const handleSubmit = (message: PromptInputMessage) => {
    send(message.text.trim());
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1">
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState
              title="Ask about the store"
              description="Support tickets, returns, inventory and sales, answered from back-office data."
            />
          ) : (
            messages.map((message) => {
              return <AdminMessage key={message.id} message={message} />;
            })
          )}

          {isThinking && (
            <div role="status" className="text-sm text-muted-foreground">
              <Shimmer>Thinking…</Shimmer>
            </div>
          )}

          {error && !isBusy && (
            <div role="alert" className="flex flex-col items-start gap-3 text-sm">
              <p>Sorry, something went wrong while answering. Please try again.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  regenerate();
                }}
              >
                <RotateCcw />
                Try again
              </Button>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="flex flex-col gap-3 border-t p-3">
        {messages.length === 0 && (
          <Suggestions>
            {SUGGESTIONS.map((suggestion) => {
              return <Suggestion key={suggestion} suggestion={suggestion} onClick={send} />;
            })}
          </Suggestions>
        )}
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => {
                return setInput(e.currentTarget.value);
              }}
              placeholder="Ask the admin agent…"
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit status={status} onStop={stop} disabled={!isBusy && !input.trim()} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
