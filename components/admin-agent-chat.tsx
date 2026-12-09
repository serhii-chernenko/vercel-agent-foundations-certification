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

import { AdminAgentSteps, isAdminToolPart } from "@/components/admin-agent-steps";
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

const PENDING_REPLY: AdminAgentUIMessage = { id: "pending-reply", role: "assistant", parts: [] };

interface AdminMessageProps {
  message: AdminAgentUIMessage;
  isWorking: boolean;
}

function AdminMessage({ message, isWorking }: AdminMessageProps) {
  const text = message.parts
    .map((part) => {
      return part.type === "text" ? part.text : "";
    })
    .join("");
  const toolParts = message.parts.filter(isAdminToolPart);
  const hasToolResults = toolParts.some((part) => {
    return part.state === "output-available";
  });
  const pendingLabel =
    isWorking && !text ? (hasToolResults ? "Preparing a reply" : "Thinking") : null;

  if (!text && toolParts.length === 0 && !pendingLabel) {
    return null;
  }

  if (message.role === "user") {
    return (
      <Message from="user">
        <MessageContent>{text}</MessageContent>
      </Message>
    );
  }

  return (
    <Message from="assistant">
      <MessageContent>
        {toolParts.length > 0 ? (
          <AdminAgentSteps parts={toolParts} pendingLabel={pendingLabel} isWorking={isWorking} />
        ) : (
          pendingLabel && (
            <div role="status" className="text-muted-foreground">
              <Shimmer>{`${pendingLabel}…`}</Shimmer>
            </div>
          )
        )}
        {text && <MessageResponse>{text}</MessageResponse>}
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
  const isAwaitingFirstChunk = isBusy && lastMessage?.role === "user";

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
              return (
                <AdminMessage
                  key={message.id}
                  message={message}
                  isWorking={isBusy && message === lastMessage && message.role === "assistant"}
                />
              );
            })
          )}

          {isAwaitingFirstChunk && <AdminMessage message={PENDING_REPLY} isWorking />}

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
