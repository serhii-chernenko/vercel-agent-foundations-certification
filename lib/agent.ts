/**
 * This is where your agent will live.
 *
 * During the workshop you'll define a `ToolLoopAgent` here, give it a model
 * and instructions, and later add tools (web search, sandbox, etc.). The
 * route handler in `app/api/chat/route.ts` and the `useChat` call in
 * `components/agent-chat.tsx` will both import from this file.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/chat-agent
 */

import type { InferAgentUIMessage } from "ai";

import { ToolLoopAgent } from "ai";

export const SHOPPING_AGENT_MODEL = "openai/gpt-5-mini";

const SHOPPING_INSTRUCTIONS = `You are the shopping assistant of Ship It Shop, an online store for developer swag.

Help customers find products, understand individual items, and request returns for their orders.

Rules:
- Greetings, thanks, and small talk are fine: reply briefly and warmly, then offer help with products or returns.
- If a request is not about the store, its products, or a return, do not answer it. Say in one sentence that you help with Ship It Shop, and ask what they are looking for in the store.
- Never invent products, prices, stock, or order details. If you do not have the data, say so.
- Keep answers short and friendly. Use plain language; do not mention internal tools or APIs.`;

export const shoppingAgent = new ToolLoopAgent({
  model: SHOPPING_AGENT_MODEL,
  instructions: SHOPPING_INSTRUCTIONS,
});

export type ShoppingAgentUIMessage = InferAgentUIMessage<typeof shoppingAgent>;
