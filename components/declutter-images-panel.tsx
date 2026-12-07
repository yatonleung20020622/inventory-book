"use client";

import { DeleteOutlined, UploadOutlined } from "@ant-design/icons";
import { App, Button, Popconfirm, Space, Upload, type UploadProps } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  deleteDeclutterListingImage,
  listDeclutterListingImages,
  uploadDeclutterListingImage,
  type DeclutterImageRecord,
} from "@/lib/actions/declutter-images";
import { compressImageFile } from "@/lib/compress-image";

function formatByteSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[unitIndex]}`;
}

export function DeclutterImagesPanel({
  listingId,
  listingTitle,
  compact = false,
  initialImages,
}: {
  listingId: string;
  listingTitle?: string;
  compact?: boolean;
  initialImages?: DeclutterImageRecord[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [loading, setLoading] = useState(!initialImages);
  const [images, setImages] = useState<DeclutterImageRecord[]>(
    initialImages ?? [],
  );

  async function refreshImages() {
    setLoading(true);
    try {
      const rows = await listDeclutterListingImages(listingId);
      setImages(rows);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Failed to load images.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialImages) {
      setImages(initialImages);
      setLoading(false);
      return;
    }
    void refreshImages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  function onDelete(imageId: string) {
    startTransition(async () => {
      const result = await deleteDeclutterListingImage(imageId);
      if (!result.ok) {
        message.error(result.message);
        return;
      }
      message.success(result.message);
      setImages((prev) => prev.filter((image) => image.id !== imageId));
      router.refresh();
    });
  }

  const uploadProps: UploadProps = {
    accept: "image/jpeg,image/png,image/webp,image/gif",
    showUploadList: false,
    multiple: true,
    disabled: pending,
    customRequest: async ({ file, onError, onSuccess }) => {
      try {
        const raw = file as File;
        message.loading({
          content: "Compressing…",
          key: "declutter-image-upload",
          duration: 0,
        });
        const compressed = await compressImageFile(raw, {
          maxWidth: 1600,
          maxHeight: 1600,
          quality: 0.72,
          mimeType: "image/jpeg",
        });
        message.loading({
          content: "Uploading…",
          key: "declutter-image-upload",
          duration: 0,
        });
        const formData = new FormData();
        formData.append("file", compressed);
        const result = await uploadDeclutterListingImage(listingId, formData);
        if (!result.ok) {
          message.error({
            content: result.message,
            key: "declutter-image-upload",
          });
          onError?.(new Error(result.message));
          return;
        }
        message.success({
          content: result.message,
          key: "declutter-image-upload",
        });
        if (result.image) {
          setImages((prev) => [...prev, result.image!]);
        } else {
          await refreshImages();
        }
        onSuccess?.(result);
        router.refresh();
      } catch (error) {
        const err =
          error instanceof Error ? error : new Error("Upload failed.");
        message.error({
          content: err.message,
          key: "declutter-image-upload",
        });
        onError?.(err);
      }
    },
  };

  return (
    <section
      style={{
        padding: compact ? 0 : 16,
        borderRadius: compact ? 0 : 8,
        border: compact ? "none" : "1px solid var(--border-color)",
        background: compact ? "transparent" : "var(--card-bg)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <div>
          <h3
            style={{
              margin: 0,
              fontSize: compact ? 15 : 16,
              fontWeight: 600,
            }}
          >
            Photos{" "}
            <span style={{ color: "var(--muted)", fontWeight: 400 }}>
              ({images.length})
            </span>
          </h3>
          <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>
            {listingTitle
              ? `Images for ${listingTitle}. Compressed before upload.`
              : "Images are compressed in your browser before upload."}
          </p>
        </div>
        <Space wrap>
          <Upload {...uploadProps}>
            <Button type="primary" icon={<UploadOutlined />} loading={pending}>
              Upload
            </Button>
          </Upload>
        </Space>
      </div>

      {loading && images.length === 0 ? (
        <p style={{ margin: 0, color: "var(--muted)" }}>Loading photos…</p>
      ) : images.length === 0 ? (
        <p style={{ margin: 0, color: "var(--muted)" }}>No photos yet.</p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
            gap: 12,
          }}
        >
          {images.map((image) => (
            <div
              key={image.id}
              style={{
                border: "1px solid var(--border-color)",
                borderRadius: 8,
                overflow: "hidden",
                background: "var(--page-bg)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.fileName}
                style={{
                  display: "block",
                  width: "100%",
                  height: 120,
                  objectFit: "cover",
                }}
              />
              <div style={{ padding: "8px 10px" }}>
                <div
                  title={image.fileName}
                  style={{
                    fontSize: 12,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {image.fileName}
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>
                  {formatByteSize(image.sizeBytes)}
                </div>
                <Popconfirm
                  title="Delete this image?"
                  onConfirm={() => onDelete(image.id)}
                >
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    aria-label={`Delete ${image.fileName}`}
                    style={{ marginTop: 4, paddingInline: 0 }}
                  >
                    Delete
                  </Button>
                </Popconfirm>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
