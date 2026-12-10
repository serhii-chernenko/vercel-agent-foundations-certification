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
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { MessageSquarePlus, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

import { AdminAgentSteps, isAdminToolPart } from "@/components/admin-agent-steps";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  PromptInput,
  PromptInputBody,
  PromptInputButton,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { ActivityIndicator, ChatBubble, ChatResponse } from "@/components/chat-bubble";
import { Button } from "@/components/ui/button";

const SUGGESTIONS = [
  "Show me low-stock items",
  "What were yesterday's top sellers?",
  "Summarize this week's revenue",
];

const MESSAGES_STORAGE_KEY = "admin-chat-messages";
const RUN_ID_STORAGE_KEY = "admin-chat-run-id";

function readStoredMessages(): AdminAgentUIMessage[] {
  try {
    const storedMessages = JSON.parse(sessionStorage.getItem(MESSAGES_STORAGE_KEY) ?? "[]");

    return Array.isArray(storedMessages) ? storedMessages : [];
  } catch {
    return [];
  }
}

function cancelActiveRun() {
  const runId = sessionStorage.getItem(RUN_ID_STORAGE_KEY);

  if (!runId) {
    return;
  }

  sessionStorage.removeItem(RUN_ID_STORAGE_KEY);
  void fetch(`/api/admin/chat/${encodeURIComponent(runId)}/cancel`, { method: "POST" });
}

const adminChatTransport = new WorkflowChatTransport<AdminAgentUIMessage>({
  api: "/api/admin/chat",
  onChatSendMessage: (response) => {
    const runId = response.headers.get("x-workflow-run-id");

    if (runId) {
      sessionStorage.setItem(RUN_ID_STORAGE_KEY, runId);
    }
  },
  onChatEnd: () => {
    sessionStorage.removeItem(RUN_ID_STORAGE_KEY);
  },
  prepareReconnectToStreamRequest: ({ api, ...request }) => {
    const runId = sessionStorage.getItem(RUN_ID_STORAGE_KEY);

    return {
      ...request,
      api: runId ? `/api/admin/chat/${encodeURIComponent(runId)}/stream` : api,
    };
  },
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

  return (
    <ChatBubble from={message.role} isWide={toolParts.length > 0}>
      {toolParts.length > 0 ? (
        <AdminAgentSteps parts={toolParts} pendingLabel={pendingLabel} isWorking={isWorking} />
      ) : (
        pendingLabel && <ActivityIndicator>{`${pendingLabel}…`}</ActivityIndicator>
      )}
      {text && <ChatResponse>{text}</ChatResponse>}
    </ChatBubble>
  );
}

export function AdminAgentChat() {
  const [input, setInput] = useState("");
  const [isRestored, setIsRestored] = useState(false);
  const { messages, setMessages, sendMessage, resumeStream, status, stop, error, regenerate } =
    useChat<AdminAgentUIMessage>({
      transport: adminChatTransport,
      onError: () => {
        sessionStorage.removeItem(RUN_ID_STORAGE_KEY);
      },
    });

  useEffect(() => {
    const storedMessages = readStoredMessages();
    const hasActiveRun = sessionStorage.getItem(RUN_ID_STORAGE_KEY) !== null;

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
      sessionStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      sessionStorage.removeItem(MESSAGES_STORAGE_KEY);
    }
  }, [isRestored, messages, status]);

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

  const handleStop = () => {
    stop();
    cancelActiveRun();
  };

  const handleRegenerate = () => {
    cancelActiveRun();
    regenerate();
  };

  const handleNewChat = () => {
    stop();
    cancelActiveRun();
    setMessages([]);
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
              <Button variant="outline" size="sm" onClick={handleRegenerate}>
                <RotateCcw />
                Try again
              </Button>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="flex flex-col gap-3 border-t p-3">
        {isRestored && messages.length === 0 && (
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
            <PromptInputTools>
              {messages.length > 0 && (
                <PromptInputButton onClick={handleNewChat}>
                  <MessageSquarePlus className="size-4" />
                  New chat
                </PromptInputButton>
              )}
            </PromptInputTools>
            <PromptInputSubmit
              status={status}
              onStop={handleStop}
              disabled={!isBusy && !input.trim()}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
