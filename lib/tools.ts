/**
 * This is where the tools for your agent will live.
 *
 * During the workshop you'll define tools in this file that your agents
 * will choose to run depending on the question or request that is made
 * to them.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/tools
 */

import type { Product } from "@/lib/types";

import { tool } from "ai";
import { z } from "zod";

import { getCategories, getProducts } from "@/lib/api";

const DEFAULT_SEARCH_LIMIT = 6;
const MAX_SEARCH_LIMIT = 24;

export interface ProductSummary {
  id: string;
  name: string;
  price: number;
  currency: string;
  category: string;
  image: string | null;
}

function toProductSummary(product: Product): ProductSummary {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    currency: product.currency,
    category: product.category,
    image: product.images[0] ?? null,
  };
}

export const getAllCategories = tool({
  description:
    "List every product category in the store with its slug, name and product count. Call it before filtering a search by category.",
  inputSchema: z.object({}),
  execute: async () => {
    try {
      const categories = await getCategories();

      return { categories };
    } catch {
      throw new Error("The store categories are unavailable right now.");
    }
  },
});

export const searchProducts = tool({
  description:
    "Search the store catalog by free text and/or category slug. Leave both empty to browse the whole catalog.",
  inputSchema: z.object({
    query: z
      .string()
      .trim()
      .max(100)
      .optional()
      .describe("Words to match against product names and descriptions."),
    category: z
      .string()
      .trim()
      .max(50)
      .optional()
      .describe("A category slug exactly as returned by getAllCategories."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(MAX_SEARCH_LIMIT)
      .optional()
      .describe(`How many products to return. Defaults to ${DEFAULT_SEARCH_LIMIT}.`),
  }),
  execute: async ({ query, category, limit = DEFAULT_SEARCH_LIMIT }) => {
    try {
      const products = await getProducts({
        search: query || undefined,
        category: category || undefined,
        limit,
      });

      return { products: products.map(toProductSummary) };
    } catch {
      throw new Error("The product search is unavailable right now.");
    }
  },
});

export const shoppingTools = {
  getAllCategories,
  searchProducts,
};
