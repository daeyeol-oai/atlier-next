export const supportedLocales = ["en", "ko", "zh"] as const;

export type SupportedLocale = (typeof supportedLocales)[number];
export type UserRole = "CUSTOMER" | "ADMIN";
export type ProductStatus = "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "ARCHIVED";
export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";
export type OrderStatus = "PLACED" | "PROCESSING" | "FULFILLED" | "CANCELLED";
export type PaymentStatus = "PENDING" | "PAID" | "REFUNDED" | "FAILED";
export type ImprovementStatus =
  | "DRAFT"
  | "ISSUE_CREATED"
  | "TRIAGING"
  | "SPEC_READY"
  | "FAILED";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  locale: SupportedLocale;
}

export interface PostalAddress {
  name: string;
  line1: string;
  line2?: string;
  city: string;
  region?: string;
  postalCode: string;
  country: string;
  phone?: string;
}

export interface ProductTranslationInput {
  name: string;
  shortDescription?: string;
  description: string;
  story?: string;
  imageAlt?: string;
  material?: string[];
  finish?: string;
  dimensions?: string;
  leadTime?: string;
  care?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface ProductImageInput {
  url: string;
  alt?: Partial<Record<SupportedLocale, string>>;
  width?: number;
  height?: number;
}

export interface ProductRecord {
  id: string;
  slug: string;
  sku: string;
  categorySlug: string | null;
  status: ProductStatus;
  priceCents: number;
  currency: string;
  stock: number;
  dimensions: Record<string, string | number> | null;
  materials: string[];
  featured: boolean;
  aiGenerated: boolean;
  reviewStatus: ReviewStatus;
  name: string;
  shortDescription: string | null;
  description: string;
  story: string | null;
  imageAlt: string | null;
  finish: string | null;
  localizedDimensions: string | null;
  leadTime: string | null;
  care: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  images: Array<{
    id: string;
    url: string;
    alt: string;
    width: number | null;
    height: number | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CartIdentity {
  userId?: string;
  guestToken?: string;
}

export interface AuditEventInput {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: unknown;
}

export interface AgentTimelineEvent {
  id: string;
  conversationId: string;
  sequence: number;
  eventType: string;
  actor: "USER" | "ASSISTANT" | "TOOL" | "SYSTEM";
  payload: unknown;
  toolName: string | null;
  toolCallId: string | null;
  createdAt: string;
}
