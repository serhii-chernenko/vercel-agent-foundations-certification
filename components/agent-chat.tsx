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
import type { StickToBottomContext } from "use-stick-to-bottom";

import type { PromptInputMessage } from "@/components/ai-elements/prompt-input";
import type { ShoppingAgentUIMessage } from "@/lib/agent";

import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { Bot, MessageSquarePlus, RefreshCcw, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
  PromptInputButton,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { ShoppingAgentSteps } from "@/components/shopping-agent-steps";
import {
  getDetailedProductIds,
  isShoppingToolPart,
  ShoppingToolResult,
} from "@/components/shopping-tool-parts";
import { Button } from "@/components/ui/button";

const BUBBLE_CLASS = [
  "relative overflow-visible drop-shadow-xs before:absolute before:bottom-0 before:size-3 before:bg-inherit",
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-br-none group-[.is-user]:bg-foreground group-[.is-user]:text-background group-[.is-user]:before:-right-2 group-[.is-user]:before:[clip-path:polygon(0_0,100%_100%,0_100%)]",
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

interface ActivityIndicatorProps {
  children: string;
}

function ActivityIndicator({ children }: ActivityIndicatorProps) {
  return (
    <div role="status" className="text-muted-foreground">
      <Shimmer>{children}</Shimmer>
    </div>
  );
}

function showsOwnProgress(message: ShoppingAgentUIMessage) {
  const lastPart = message.parts.findLast((part) => {
    return part.type === "text" || isShoppingToolPart(part);
  });

  return lastPart?.type === "text" && lastPart.text.length > 0;
}

const PENDING_REPLY: ShoppingAgentUIMessage = { id: "pending-reply", role: "assistant", parts: [] };

interface ChatMessageBubbleProps {
  message: ShoppingAgentUIMessage;
  isWorking: boolean;
}

function ChatMessageBubble({ message, isWorking }: ChatMessageBubbleProps) {
  const toolParts = message.parts.filter(isShoppingToolPart);
  const detailedProductIds = getDetailedProductIds(toolParts);
  const hasRenderedProducts = toolParts.some((part) => {
    return part.type !== "tool-getAllCategories" && part.state === "output-available";
  });
  const pendingLabel =
    isWorking && !showsOwnProgress(message)
      ? hasRenderedProducts
        ? "Preparing a reply"
        : "Thinking"
      : null;

  return (
    <ChatBubble from={message.role}>
      {toolParts.length > 0 ? (
        <ShoppingAgentSteps parts={toolParts} pendingLabel={pendingLabel} isWorking={isWorking} />
      ) : (
        pendingLabel && <ActivityIndicator>{`${pendingLabel}…`}</ActivityIndicator>
      )}
      {message.parts.map((part, index) => {
        const key = `${message.id}-${index}`;

        if (part.type === "text") {
          return (
            <MessageResponse
              key={key}
              className="[&_ol]:list-outside [&_ol]:pl-5 [&_ul]:list-outside [&_ul]:pl-4"
            >
              {part.text}
            </MessageResponse>
          );
        }

        if (isShoppingToolPart(part)) {
          return (
            <ShoppingToolResult
              key={key}
              part={part}
              detailedProductIds={detailedProductIds}
              isWorking={isWorking}
            />
          );
        }

        return null;
      })}
    </ChatBubble>
  );
}

function hasVisibleContent(message: ShoppingAgentUIMessage | undefined) {
  return (
    message?.parts.some((part) => {
      return (part.type === "text" && part.text.length > 0) || isShoppingToolPart(part);
    }) ?? false
  );
}

const MESSAGES_STORAGE_KEY = "shopping-chat-messages";
const RUN_ID_STORAGE_KEY = "shopping-chat-run-id";

function readStoredMessages(): ShoppingAgentUIMessage[] {
  try {
    const storedMessages = JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY) ?? "[]");

    return Array.isArray(storedMessages) ? storedMessages : [];
  } catch {
    return [];
  }
}

function cancelActiveRun() {
  const runId = localStorage.getItem(RUN_ID_STORAGE_KEY);

  if (!runId) {
    return;
  }

  localStorage.removeItem(RUN_ID_STORAGE_KEY);
  void fetch(`/api/chat/${encodeURIComponent(runId)}/cancel`, { method: "POST" });
}

const chatTransport = new WorkflowChatTransport<ShoppingAgentUIMessage>({
  api: "/api/chat",
  onChatSendMessage: (response) => {
    const runId = response.headers.get("x-workflow-run-id");

    if (runId) {
      localStorage.setItem(RUN_ID_STORAGE_KEY, runId);
    }
  },
  onChatEnd: () => {
    localStorage.removeItem(RUN_ID_STORAGE_KEY);
  },
  prepareReconnectToStreamRequest: ({ api, ...request }) => {
    const runId = localStorage.getItem(RUN_ID_STORAGE_KEY);

    return { ...request, api: runId ? `/api/chat/${encodeURIComponent(runId)}/stream` : api };
  },
});

export function AgentChat() {
  const [input, setInput] = useState("");
  const [isStopped, setIsStopped] = useState(false);
  const [isRestored, setIsRestored] = useState(false);
  const conversationRef = useRef<StickToBottomContext>(null);
  const { messages, setMessages, sendMessage, resumeStream, status, stop, error, regenerate } =
    useChat<ShoppingAgentUIMessage>({
      transport: chatTransport,
      onError: () => {
        localStorage.removeItem(RUN_ID_STORAGE_KEY);
      },
    });

  useEffect(() => {
    const storedMessages = readStoredMessages();
    const hasActiveRun = localStorage.getItem(RUN_ID_STORAGE_KEY) !== null;

    if (hasActiveRun) {
      const lastStoredMessage = storedMessages.at(-1);

      setMessages(
        lastStoredMessage?.role === "assistant" ? storedMessages.slice(0, -1) : storedMessages,
      );
      resumeStream();
    } else {
      setMessages(storedMessages);
    }

    setIsRestored(true);
  }, [setMessages, resumeStream]);

  useEffect(() => {
    if (!isRestored || status === "streaming") {
      return;
    }

    try {
      localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      localStorage.removeItem(MESSAGES_STORAGE_KEY);
    }
  }, [isRestored, messages, status]);

  const lastMessage = messages.at(-1);
  const isBusy = status === "submitted" || status === "streaming";
  const isAwaitingFirstChunk = isBusy && lastMessage?.role === "user";
  const canRegenerate = isStopped && !isBusy && !input.trim();

  const handleStop = () => {
    stop();
    cancelActiveRun();
    setIsStopped(true);
  };

  const handleRegenerate = () => {
    cancelActiveRun();
    setIsStopped(false);
    regenerate();
  };

  const handleNewChat = () => {
    stop();
    cancelActiveRun();
    setMessages([]);
    setIsStopped(false);
    setInput("");
  };

  const handleSubmit = (message: PromptInputMessage) => {
    const text = message.text.trim();

    if (!text || isBusy) {
      return;
    }

    setIsStopped(false);
    sendMessage({ text });
    conversationRef.current?.scrollToBottom();
    setInput("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1" contextRef={conversationRef}>
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState
              title="How can I help?"
              description="Ask me to find products, explain an item, or start a return."
            />
          ) : (
            [
              ...messages.map((message, index) => {
                const isStreamingReply =
                  isBusy && message.role === "assistant" && message === lastMessage;

                if (message.role !== "user" && !hasVisibleContent(message) && !isStreamingReply) {
                  return null;
                }

                return (
                  <ChatMessageBubble
                    key={`message-${index}`}
                    message={message}
                    isWorking={isStreamingReply}
                  />
                );
              }),
              isAwaitingFirstChunk && (
                <ChatMessageBubble
                  key={`message-${messages.length}`}
                  message={PENDING_REPLY}
                  isWorking
                />
              ),
            ]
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
            <PromptInputTools>
              {messages.length > 0 && (
                <PromptInputButton onClick={handleNewChat}>
                  <MessageSquarePlus className="size-4" />
                  New chat
                </PromptInputButton>
              )}
            </PromptInputTools>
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
