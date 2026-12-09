"use client";

import type { ReactNode } from "react";

import type { ShoppingAgentUIMessage } from "@/lib/agent";
import type { ProductSummary } from "@/lib/tools";

import { CircleAlert, ImageOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type ShoppingMessagePart = ShoppingAgentUIMessage["parts"][number];

export type SearchProductsPart = Extract<ShoppingMessagePart, { type: "tool-searchProducts" }>;

type GetAllCategoriesPart = Extract<ShoppingMessagePart, { type: "tool-getAllCategories" }>;

export type ShoppingToolPart = SearchProductsPart | GetAllCategoriesPart;

interface ToolErrorProps {
  children: ReactNode;
}

interface ChatProductCardProps {
  product: ProductSummary;
  isWide: boolean;
}

interface SearchProductsResultProps {
  part: SearchProductsPart;
}

interface GetAllCategoriesResultProps {
  part: GetAllCategoriesPart;
}

interface ShoppingToolResultProps {
  part: ShoppingToolPart;
}

export function isShoppingToolPart(part: ShoppingMessagePart): part is ShoppingToolPart {
  return part.type === "tool-searchProducts" || part.type === "tool-getAllCategories";
}

function ToolError({ children }: ToolErrorProps) {
  return (
    <div role="alert" className="flex items-center gap-2 text-sm text-destructive-foreground">
      <CircleAlert className="size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

function ChatProductCard({ product, isWide }: ChatProductCardProps) {
  return (
    <Link
      href={`/products/${product.id}`}
      className={cn(
        "group flex h-full overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        isWide ? "flex-row" : "flex-col",
      )}
    >
      <div
        className={cn(
          "relative aspect-square shrink-0 overflow-hidden bg-secondary",
          isWide && "w-1/2",
        )}
      >
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="10rem"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageOff aria-hidden className="size-5" />
          </div>
        )}
      </div>
      <div className={cn("flex flex-1 flex-col gap-0.5 p-2", isWide && "justify-center")}>
        <p className="line-clamp-2 text-xs font-medium text-foreground">{product.name}</p>
        <p className={cn("text-xs text-muted-foreground", !isWide && "mt-auto")}>
          {formatPrice(product.price, product.currency)}
        </p>
      </div>
    </Link>
  );
}

function SearchProductsResult({ part }: SearchProductsResultProps) {
  if (part.state === "output-error") {
    return <ToolError>Sorry, I couldn&apos;t search the catalog right now.</ToolError>;
  }

  if (part.state !== "output-available") {
    return null;
  }

  const { products } = part.output;

  if (products.length === 0) {
    return null;
  }

  return (
    <ul aria-label="Products" className="mb-2 grid w-80 max-w-full grid-cols-2 gap-2">
      {products.map((product, index) => {
        const isWide = products.length % 2 === 1 && index === products.length - 1;

        return (
          <li key={product.id} className={cn(isWide && "col-span-2")}>
            <ChatProductCard product={product} isWide={isWide} />
          </li>
        );
      })}
    </ul>
  );
}

function GetAllCategoriesResult({ part }: GetAllCategoriesResultProps) {
  if (part.state === "output-error") {
    return <ToolError>Sorry, I couldn&apos;t load the categories right now.</ToolError>;
  }

  return null;
}

export function ShoppingToolResult({ part }: ShoppingToolResultProps) {
  if (part.type === "tool-searchProducts") {
    return <SearchProductsResult part={part} />;
  }

  return <GetAllCategoriesResult part={part} />;
}
