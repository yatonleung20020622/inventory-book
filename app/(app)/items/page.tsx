import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { listCategories } from "@/lib/actions/categories";
import { listItems } from "@/lib/actions/items";
import { listLocations } from "@/lib/actions/locations";
import { ItemsManager } from "./items-manager";

async function ItemsContent() {
  await connection();
  const [items, locations, categories] = await Promise.all([
    listItems("active"),
    listLocations(),
    listCategories(),
  ]);

  return (
    <ItemsManager
      items={items}
      locations={locations.map((location) => ({
        id: location.id,
        name: location.name,
        isExpired: location.isExpired,
        isDefault: location.isDefault,
      }))}
      categories={categories.map((category) => ({
        id: category.id,
        name: category.name,
        color: category.color,
      }))}
    />
  );
}

export default function ItemsPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading items" variant="list" />}>
      <ItemsContent />
    </Suspense>
  );
}
