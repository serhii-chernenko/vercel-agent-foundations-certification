/**
 * This is where the tools for your agent will live.
 *
 * During the workshop you'll define tools in this file that your agents
 * will choose to run depending on the question or request that is made
 * to them.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/tools
 */

import type { Product, StockInfo } from "@/lib/types";

import { tool } from "ai";
import { FatalError } from "workflow";
import { z } from "zod";

import {
  ApiRequestError,
  getCategories,
  getProductById,
  getProductStock,
  getProducts,
} from "@/lib/api";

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

export interface ProductDetails extends Omit<ProductSummary, "image"> {
  description: string;
  images: string[];
  tags: string[];
}

export interface ProductAvailability {
  isInStock: boolean;
  isLowStock: boolean;
  quantity: number;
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

function toProductDetails(product: Product): ProductDetails {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    currency: product.currency,
    category: product.category,
    description: product.description,
    images: product.images.slice(0, 4),
    tags: product.tags,
  };
}

function toProductAvailability(stock: StockInfo): ProductAvailability {
  return { isInStock: stock.inStock, isLowStock: stock.lowStock, quantity: stock.stock };
}

function isNotFoundError(error: unknown) {
  return error instanceof ApiRequestError && error.status === 404;
}

function toStepError(error: unknown, message: string) {
  const isClientError =
    error instanceof ApiRequestError && error.status >= 400 && error.status < 500;

  return isClientError ? new FatalError(message) : new Error(message, { cause: error });
}

async function listCategories() {
  "use step";

  try {
    const categories = await getCategories();

    return { categories };
  } catch (error) {
    throw toStepError(error, "The store categories are unavailable right now.");
  }
}

export const getAllCategories = tool({
  description:
    "List every product category in the store with its slug, name and product count. Call it before filtering a search by category.",
  inputSchema: z.object({}),
  execute: listCategories,
});

interface ProductSearchInput {
  query?: string;
  category?: string;
  limit?: number;
}

async function findProducts({ query, category, limit = DEFAULT_SEARCH_LIMIT }: ProductSearchInput) {
  "use step";

  try {
    const products = await getProducts({
      search: query || undefined,
      category: category || undefined,
      limit,
    });

    return { products: products.map(toProductSummary) };
  } catch (error) {
    throw toStepError(error, "The product search is unavailable right now.");
  }
}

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
  execute: findProducts,
});

async function findProduct(reference: string) {
  try {
    return await getProductById(reference);
  } catch (error) {
    if (!isNotFoundError(error)) {
      throw error;
    }
  }

  const [match] = await getProducts({ search: reference, limit: 1 });

  return match ?? null;
}

async function findAvailability(productId: string) {
  try {
    return toProductAvailability(await getProductStock(productId));
  } catch {
    return null;
  }
}

interface ProductDetailsInput {
  product: string;
}

async function lookUpProductDetails({ product: reference }: ProductDetailsInput) {
  "use step";

  try {
    const product = await findProduct(reference);

    if (!product) {
      return { status: "not-found" as const };
    }

    return {
      status: "found" as const,
      product: toProductDetails(product),
      availability: await findAvailability(product.id),
    };
  } catch (error) {
    throw toStepError(error, "The product details are unavailable right now.");
  }
}

export const getProductDetails = tool({
  description:
    "Get the full details of one product: description, price, images, tags and current stock. Use it when the customer asks about a specific product. No search is needed first.",
  inputSchema: z.object({
    product: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .describe(
        "The product id or slug from earlier results, or the product name the customer used.",
      ),
  }),
  execute: lookUpProductDetails,
});

export const shoppingTools = {
  getAllCategories,
  searchProducts,
  getProductDetails,
};
