import type { IconProps } from "@phosphor-icons/react";
import {
  ArrowRightIcon,
  ArrowSquareOutIcon,
  CaretDownIcon,
  CheckIcon,
  ClipboardTextIcon,
  GearSixIcon,
  ListIcon,
  MagicWandIcon,
  MagnifyingGlassIcon,
  PackageIcon,
  PlusIcon,
  ReceiptIcon,
  SparkleIcon,
  SquaresFourIcon,
  StorefrontIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/ssr";

export type AdminIconName =
  | "arrow"
  | "audit"
  | "chevron"
  | "check"
  | "customers"
  | "external"
  | "improvements"
  | "menu"
  | "orders"
  | "overview"
  | "plus"
  | "products"
  | "search"
  | "settings"
  | "spark"
  | "store";

const icons = {
  arrow: ArrowRightIcon,
  audit: ClipboardTextIcon,
  chevron: CaretDownIcon,
  check: CheckIcon,
  customers: UsersThreeIcon,
  external: ArrowSquareOutIcon,
  improvements: MagicWandIcon,
  menu: ListIcon,
  orders: ReceiptIcon,
  overview: SquaresFourIcon,
  plus: PlusIcon,
  products: PackageIcon,
  search: MagnifyingGlassIcon,
  settings: GearSixIcon,
  spark: SparkleIcon,
  store: StorefrontIcon,
};

export function AdminIcon({ name, weight = "light", ...props }: IconProps & { name: AdminIconName }) {
  const Icon = icons[name];
  return <Icon aria-hidden="true" weight={weight} {...props} />;
}
