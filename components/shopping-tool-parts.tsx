"use client";

import type { ReactNode } from "react";

import type { ShoppingAgentUIMessage } from "@/lib/agent";
import type { ProductAvailability, ProductDetails, ProductSummary } from "@/lib/tools";

import { CircleAlert, ImageOff, PackageCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type ShoppingMessagePart = ShoppingAgentUIMessage["parts"][number];

export type SearchProductsPart = Extract<ShoppingMessagePart, { type: "tool-searchProducts" }>;

type GetAllCategoriesPart = Extract<ShoppingMessagePart, { type: "tool-getAllCategories" }>;

export type GetProductDetailsPart = Extract<
  ShoppingMessagePart,
  { type: "tool-getProductDetails" }
>;

export type ReturnOrderPart = Extract<ShoppingMessagePart, { type: "tool-returnOrder" }>;

export type ShoppingToolPart =
  | SearchProductsPart
  | GetAllCategoriesPart
  | GetProductDetailsPart
  | ReturnOrderPart;

interface ToolErrorProps {
  children: ReactNode;
}

interface ChatProductCardProps {
  product: ProductSummary;
  isWide: boolean;
}

interface SearchProductsResultProps {
  part: SearchProductsPart;
  detailedProductIds: Set<string>;
}

interface GetAllCategoriesResultProps {
  part: GetAllCategoriesPart;
}

interface ProductImageProps {
  src: string | undefined;
  alt: string;
  sizes: string;
}

interface AvailabilityBadgeProps {
  availability: ProductAvailability | null;
}

interface ProductDetailsCardProps {
  product: ProductDetails;
  availability: ProductAvailability | null;
}

interface GetProductDetailsResultProps {
  part: GetProductDetailsPart;
  isWorking: boolean;
}

interface ReturnOrderResultProps {
  part: ReturnOrderPart;
}

interface ShoppingToolResultProps {
  part: ShoppingToolPart;
  detailedProductIds: Set<string>;
  isWorking: boolean;
}

export function isShoppingToolPart(part: ShoppingMessagePart): part is ShoppingToolPart {
  return (
    part.type === "tool-searchProducts" ||
    part.type === "tool-getAllCategories" ||
    part.type === "tool-getProductDetails" ||
    part.type === "tool-returnOrder"
  );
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

export function getDetailedProductIds(parts: ShoppingToolPart[]) {
  const productIds = parts.flatMap((part) => {
    if (
      part.type !== "tool-getProductDetails" ||
      part.state !== "output-available" ||
      part.output.status !== "found"
    ) {
      return [];
    }

    return [part.output.product.id];
  });

  return new Set(productIds);
}

function SearchProductsResult({ part, detailedProductIds }: SearchProductsResultProps) {
  if (part.state === "output-error") {
    return <ToolError>Sorry, I couldn&apos;t search the catalog right now.</ToolError>;
  }

  if (part.state !== "output-available") {
    return null;
  }

  const products = part.output.products.filter((product) => {
    return !detailedProductIds.has(product.id);
  });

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

function ProductImage({ src, alt, sizes }: ProductImageProps) {
  if (!src) {
    return (
      <div className="flex size-full items-center justify-center text-muted-foreground">
        <ImageOff aria-hidden className="size-5" />
      </div>
    );
  }

  return <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" />;
}

function AvailabilityBadge({ availability }: AvailabilityBadgeProps) {
  if (!availability) {
    return null;
  }

  const label = !availability.isInStock
    ? "Out of stock"
    : availability.isLowStock
      ? `Only ${availability.quantity} left in stock`
      : "In stock";

  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full bg-secondary px-2 py-0.5 text-xs",
        availability.isInStock ? "text-foreground" : "text-muted-foreground",
      )}
    >
      {label}
    </span>
  );
}

function ProductDetailsCard({ product, availability }: ProductDetailsCardProps) {
  const [selectedImage, setSelectedImage] = useState(0);
  const hasGallery = product.images.length > 1;

  return (
    <article
      aria-label={product.name}
      className="mb-2 flex w-80 max-w-full flex-col overflow-hidden rounded-lg border border-border bg-card"
    >
      <div className="relative aspect-square bg-secondary">
        <ProductImage src={product.images[selectedImage]} alt={product.name} sizes="20rem" />
      </div>
      {hasGallery && (
        <div className="flex gap-2 px-3 pt-3">
          {product.images.map((image, index) => {
            return (
              <button
                key={image}
                type="button"
                aria-label={`Show image ${index + 1} of ${product.images.length}`}
                aria-pressed={index === selectedImage}
                onClick={() => {
                  setSelectedImage(index);
                }}
                className={cn(
                  "relative size-12 overflow-hidden rounded-md border bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  index === selectedImage ? "border-foreground" : "border-border",
                )}
              >
                <ProductImage src={image} alt="" sizes="3rem" />
              </button>
            );
          })}
        </div>
      )}
      <div className="flex flex-col gap-2 p-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-medium text-foreground">{product.name}</h3>
          <p className="text-sm text-muted-foreground">
            {formatPrice(product.price, product.currency)}
          </p>
        </div>
        <AvailabilityBadge availability={availability} />
        <p className="text-xs text-muted-foreground">{product.description}</p>
        {product.tags.length > 0 && (
          <ul aria-label="Tags" className="flex flex-wrap gap-1">
            {product.tags.map((tag) => {
              return (
                <li
                  key={tag}
                  className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
                >
                  {tag}
                </li>
              );
            })}
          </ul>
        )}
        <Link
          href={`/products/${product.id}`}
          className="mt-1 inline-flex h-8 items-center justify-center rounded-md bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          View product
        </Link>
      </div>
    </article>
  );
}

function ProductDetailsSkeleton() {
  return (
    <div
      aria-hidden
      className="mb-2 flex w-80 max-w-full flex-col overflow-hidden rounded-lg border border-border bg-card"
    >
      <Skeleton className="aspect-square rounded-none" />
      <div className="flex flex-col gap-2 p-3">
        <div className="flex flex-col gap-1.5 py-0.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-16" />
        </div>
        <Skeleton className="h-5 w-16 rounded-full" />
        <div className="flex flex-col gap-1.5 py-0.5">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <div className="flex gap-1">
          <Skeleton className="h-5 w-12 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-5 w-12 rounded-full" />
        </div>
        <Skeleton className="mt-1 h-8 w-full" />
      </div>
    </div>
  );
}

function GetProductDetailsResult({ part, isWorking }: GetProductDetailsResultProps) {
  if (part.state === "output-error") {
    return <ToolError>Sorry, I couldn&apos;t load the product details right now.</ToolError>;
  }

  if (part.state !== "output-available") {
    return isWorking && part.state !== "output-denied" ? <ProductDetailsSkeleton /> : null;
  }

  if (part.output.status === "not-found") {
    return null;
  }

  return (
    <ProductDetailsCard product={part.output.product} availability={part.output.availability} />
  );
}

function ReturnOrderResult({ part }: ReturnOrderResultProps) {
  if (part.state === "output-error") {
    return <ToolError>Sorry, I couldn&apos;t file the return right now.</ToolError>;
  }

  if (part.state !== "output-available" || part.output.status === "not-found") {
    return null;
  }

  const isFiled = part.output.status === "filed";

  return (
    <article className="mb-2 flex w-80 max-w-full gap-3 rounded-lg border border-border bg-card p-3">
      <PackageCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-sm font-medium text-foreground">
          {isFiled ? "Return filed" : "Return already in progress"}
        </h3>
        <p className="text-xs text-muted-foreground">Order #{part.output.orderId}</p>
        <p className="text-xs break-words text-muted-foreground">Reason: {part.output.reason}</p>
        <p className="text-xs text-muted-foreground">
          {isFiled
            ? "We’ll email you as the return and refund move forward."
            : "We’re already processing a return for this order."}
        </p>
      </div>
    </article>
  );
}

function GetAllCategoriesResult({ part }: GetAllCategoriesResultProps) {
  if (part.state === "output-error") {
    return <ToolError>Sorry, I couldn&apos;t load the categories right now.</ToolError>;
  }

  return null;
}

export function ShoppingToolResult({
  part,
  detailedProductIds,
  isWorking,
}: ShoppingToolResultProps) {
  if (part.type === "tool-searchProducts") {
    return <SearchProductsResult part={part} detailedProductIds={detailedProductIds} />;
  }

  if (part.type === "tool-getProductDetails") {
    return <GetProductDetailsResult part={part} isWorking={isWorking} />;
  }

  if (part.type === "tool-returnOrder") {
    return <ReturnOrderResult part={part} />;
  }

  return <GetAllCategoriesResult part={part} />;
}
