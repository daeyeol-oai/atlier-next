import { storeCopy } from "@/lib/store/copy";
import type { StoreLocale } from "@/lib/store/types";

export function EditorialRail({ locale }: { locale: StoreLocale }) {
  const copy = storeCopy[locale];

  return (
    <aside className="qm-editorial-rail" aria-hidden="true">
      <span>{copy.editorialCurated}</span>
      <span>{copy.editorialTimeless}</span>
    </aside>
  );
}
