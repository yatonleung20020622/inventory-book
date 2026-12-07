import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppBreadcrumb } from "@/components/app-breadcrumb";
import { CategoryTag } from "@/components/category-tag";
import { ItemImagesPanel } from "@/components/item-images-panel";
import { MajorColorSwatch } from "@/components/major-color-swatch";
import { PageSkeleton } from "@/components/page-skeleton";
import { listCategories } from "@/lib/actions/categories";
import { listItemRelations } from "@/lib/actions/item-relations";
import { getItem, listItems } from "@/lib/actions/items";
import { listLocations } from "@/lib/actions/locations";
import {
  disposalMethodLabel,
  disposalStatusLabel,
  disposalTagLabel,
  workingConditionLabel,
} from "@/lib/item-disposition";
import { AddItemToBox } from "./add-item-to-box";
import { DuplicateItemButton } from "./duplicate-item-button";
import { EditItemButton } from "./edit-item-button";
import { ItemRelations } from "./item-relations";

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div
      className="detail-row"
      style={{
        padding: "12px 0",
        borderBottom: "1px solid var(--border-color)",
      }}
    >
      <div style={{ color: "var(--muted)", fontSize: 13 }}>{label}</div>
      <div style={{ wordBreak: "break-word" }}>{value}</div>
    </div>
  );
}

function EmptyValue() {
  return <span style={{ opacity: 0.45 }}>-</span>;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString();
}

async function ItemDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [item, relations, allItems, locations, categories] = await Promise.all([
    getItem(id),
    listItemRelations(id),
    listItems("all"),
    listLocations(),
    listCategories(),
  ]);
  if (!item) {
    notFound();
  }

  const itemOptions = allItems
    .filter((entry) => entry.id !== item.id)
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      brand: entry.brand,
    }));

  const brandOptions = Array.from(
    new Set(
      allItems
        .map((entry) => entry.brand.trim())
        .filter((brand) => brand.length > 0),
    ),
  ).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

  const locationOptions = locations.map((location) => ({
    id: location.id,
    name: location.name,
    isExpired: location.isExpired,
    isDefault: location.isDefault,
  }));

  const categoryOptions = categories.map((category) => ({
    id: category.id,
    name: category.name,
    color: category.color,
  }));

  return (
    <>
      <AppBreadcrumb
        outsideCard
        items={[
          { title: "Items", href: "/items" },
          { title: item.name },
        ]}
      />

      <h1 style={{ marginTop: 0, marginBottom: 8, fontSize: 24, fontWeight: 600 }}>
        {item.name}
      </h1>
      <p style={{ color: "var(--muted)", marginTop: 0, marginBottom: 24 }}>
        Item details
      </p>

      {item.notice.trim() ? (
        <div
          role="alert"
          style={{
            width: "100%",
            marginBottom: 16,
            padding: "12px 16px",
            borderRadius: 8,
            background: "rgba(250, 173, 20, 0.12)",
            border: "1px solid rgba(250, 173, 20, 0.55)",
            color: "var(--foreground)",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "#d48806",
              marginBottom: 4,
              letterSpacing: 0.02,
            }}
          >
            Notice
          </div>
          <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {item.notice}
          </div>
        </div>
      ) : null}

      <div className="item-detail-layout">
        <div
          style={{
            position: "relative",
            width: "100%",
            minWidth: 0,
            boxSizing: "border-box",
            padding: "8px 16px",
            paddingRight: 88,
            borderRadius: 8,
            background: "var(--card-bg)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 8,
              right: 8,
              zIndex: 1,
              display: "flex",
              gap: 0,
            }}
          >
            <DuplicateItemButton itemId={item.id} />
            <EditItemButton
              item={item}
              locations={locationOptions}
              categories={categoryOptions}
              brandOptions={brandOptions}
            />
          </div>
          <DetailRow label="Name" value={item.name} />
          <DetailRow label="Brand" value={item.brand || <EmptyValue />} />
          <DetailRow
            label="Major color"
            value={<MajorColorSwatch value={item.majorColor} size={20} />}
          />
          <DetailRow
            label="Location"
            value={item.locationName || <EmptyValue />}
          />
          <DetailRow
            label="Categories"
            value={
              item.categories.length > 0 ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {item.categories.map((category) => (
                    <CategoryTag
                      key={category.id}
                      name={category.name}
                      color={category.color}
                    />
                  ))}
                </div>
              ) : (
                <EmptyValue />
              )
            }
          />
          <DetailRow label="Desc" value={item.desc || <EmptyValue />} />
          <DetailRow label="Quantity" value={item.quantity} />
          <DetailRow label="Unit" value={item.unit} />
          <DetailRow
            label="Estimated price"
            value={item.estimatedPrice || <EmptyValue />}
          />
          <DetailRow
            label="Actual price"
            value={item.actualPrice || <EmptyValue />}
          />
          <DetailRow
            label="Is a container"
            value={item.isBox ? "Yes" : "No"}
          />
          {item.isBox ? (
            <DetailRow
              label="Mainly for"
              value={item.boxPurpose || <EmptyValue />}
            />
          ) : null}
          <DetailRow
            label="Working condition"
            value={
              workingConditionLabel(item.workingCondition) || <EmptyValue />
            }
          />
          <DetailRow
            label="Status"
            value={
              disposalTagLabel(item.disposalStatus, item.disposalMethod) ||
              disposalStatusLabel(item.disposalStatus) || <EmptyValue />
            }
          />
          {item.disposalStatus === "to_dispose" ||
          item.disposalStatus === "disposed" ? (
            <DetailRow
              label="Disposal method"
              value={
                disposalMethodLabel(item.disposalMethod) || <EmptyValue />
              }
            />
          ) : null}
          {item.disposalMethod === "sell" ? (
            <DetailRow
              label="Sold price"
              value={item.soldPrice || <EmptyValue />}
            />
          ) : null}
          {item.disposalStatus === "disposed" ? (
            <DetailRow
              label="Disposed on"
              value={item.disposedAt || <EmptyValue />}
            />
          ) : null}
          {item.disposalStatus === "lent" ? (
            <>
              <DetailRow
                label="Lent to"
                value={item.lentTo || <EmptyValue />}
              />
              <DetailRow
                label="Due back"
                value={item.dueDate || <EmptyValue />}
              />
            </>
          ) : null}
          {item.disposalStatus === "lost" ||
          item.disposalStatus === "lent" ? (
            <DetailRow
              label="Notes"
              value={item.custodyNotes || <EmptyValue />}
            />
          ) : null}
          <DetailRow
            label="Purchase date"
            value={item.purchaseDate || <EmptyValue />}
          />
          <DetailRow
            label="Notice"
            value={item.notice || <EmptyValue />}
          />
          <DetailRow label="Remarks" value={item.remarks || <EmptyValue />} />
          <DetailRow
            label="Created"
            value={formatDateTime(item.createdAt)}
          />
          <DetailRow
            label="Updated"
            value={formatDateTime(item.updatedAt)}
          />
        </div>

        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
          <ItemImagesPanel itemId={item.id} itemName={item.name} />
          {item.isBox ? (
            <AddItemToBox boxId={item.id} boxName={item.name} />
          ) : null}
          <ItemRelations
            itemId={item.id}
            itemName={item.name}
            relations={relations}
            itemOptions={itemOptions}
          />
        </div>
      </div>
    </>
  );
}

export default function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading item" variant="detail" />}>
      <ItemDetails params={params} />
    </Suspense>
  );
}
