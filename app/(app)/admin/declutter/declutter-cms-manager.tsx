"use client";

import {
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  PlusOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  Upload,
  type UploadFile,
} from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { DeclutterImagesPanel } from "@/components/declutter-images-panel";
import { TableFrame } from "@/components/table-frame";
import type { CategoryRecord } from "@/lib/actions/categories";
import {
  deleteDeclutterListing,
  upsertDeclutterListing,
  type DeclutterListingRecord,
} from "@/lib/actions/declutter";
import { uploadDeclutterImagesWithCompression } from "@/lib/upload-declutter-images-client";

type ListingFormValues = {
  title: string;
  description: string;
  condition: string;
  price: string;
  locationNote: string;
  contactNote: string;
  forWhom: string;
  status: DeclutterListingRecord["status"];
  sortOrder: number;
  categoryId?: string | null;
};

type DeclutterCmsManagerProps = {
  listings: DeclutterListingRecord[];
  categories: CategoryRecord[];
};

const STATUS_OPTIONS = [
  { value: "AVAILABLE", label: "Available" },
  { value: "RESERVED", label: "Reserved" },
  { value: "GONE", label: "Gone" },
  { value: "HIDDEN", label: "Hidden" },
] as const;

const emptyFormValues: ListingFormValues = {
  title: "",
  description: "",
  condition: "",
  price: "",
  locationNote: "",
  contactNote: "",
  forWhom: "",
  status: "AVAILABLE",
  sortOrder: 0,
  categoryId: null,
};

function statusColor(status: DeclutterListingRecord["status"]) {
  switch (status) {
    case "AVAILABLE":
      return "green";
    case "RESERVED":
      return "gold";
    case "GONE":
      return "default";
    case "HIDDEN":
      return "magenta";
    default:
      return "default";
  }
}

export function DeclutterCmsManager({
  listings,
  categories,
}: DeclutterCmsManagerProps) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DeclutterListingRecord | null>(null);
  const [pendingFileList, setPendingFileList] = useState<UploadFile[]>([]);
  const [form] = Form.useForm<ListingFormValues>();
  const status = Form.useWatch("status", form);

  useEffect(() => {
    if (!open) return;
    setPendingFileList([]);
    if (editing) {
      form.setFieldsValue({
        title: editing.title,
        description: editing.description,
        condition: editing.condition,
        price: editing.price,
        locationNote: editing.locationNote,
        contactNote: editing.contactNote,
        forWhom: editing.forWhom,
        status: editing.status,
        sortOrder: editing.sortOrder,
        categoryId: editing.categoryId,
      });
      return;
    }
    form.setFieldsValue(emptyFormValues);
  }, [open, editing, form]);

  function openCreate() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(listing: DeclutterListingRecord) {
    setEditing(listing);
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
    setEditing(null);
    setPendingFileList([]);
  }

  function onSubmit(values: ListingFormValues) {
    const pendingFiles = pendingFileList
      .map((entry) => entry.originFileObj)
      .filter((file): file is File => file instanceof File);

    startTransition(async () => {
      const result = await upsertDeclutterListing({
        id: editing?.id,
        title: values.title,
        description: values.description ?? "",
        condition: values.condition ?? "",
        price: values.price ?? "",
        locationNote: values.locationNote ?? "",
        contactNote: values.contactNote ?? "",
        forWhom: values.forWhom ?? "",
        status: values.status,
        sortOrder: values.sortOrder ?? 0,
        categoryId: values.categoryId ?? null,
      });

      if (!result.ok) {
        message.error(result.message);
        return;
      }

      if (!editing && result.id && pendingFiles.length > 0) {
        const uploadResult = await uploadDeclutterImagesWithCompression(
          result.id,
          pendingFiles,
        );
        if (uploadResult.failed > 0) {
          message.warning(
            `${result.message} Uploaded ${uploadResult.uploaded}/${pendingFiles.length} photos.`,
          );
        } else {
          message.success(
            `${result.message} Uploaded ${uploadResult.uploaded} photo${uploadResult.uploaded === 1 ? "" : "s"}.`,
          );
        }
      } else {
        message.success(result.message);
      }

      closeModal();
      router.refresh();
    });
  }

  function onDelete(id: string) {
    startTransition(async () => {
      const result = await deleteDeclutterListing(id);
      if (!result.ok) {
        message.error(result.message);
        return;
      }
      message.success(result.message);
      router.refresh();
    });
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 16,
        }}
      >
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Declutter CMS
          </Typography.Title>
          <Typography.Paragraph type="secondary" style={{ margin: "4px 0 0" }}>
            Manage public listings at /public/declutter. Categories come from
            your inventory categories.
          </Typography.Paragraph>
        </div>
        <Space wrap>
          <Link href="/public/declutter" target="_blank">
            <Button icon={<ExportOutlined />}>Preview public page</Button>
          </Link>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Add listing
          </Button>
        </Space>
      </div>

      <TableFrame>
        <Table
          rowKey="id"
          dataSource={listings}
          pagination={{ pageSize: 20 }}
          scroll={{ x: 900 }}
          columns={[
            {
              title: "Photos",
              dataIndex: "imageCount",
              width: 88,
              align: "center",
              render: (count: number, row) =>
                row.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={row.coverUrl}
                    alt=""
                    style={{
                      width: 48,
                      height: 48,
                      objectFit: "cover",
                      borderRadius: 6,
                      border: "1px solid var(--border-color)",
                    }}
                  />
                ) : (
                  <span style={{ color: "var(--muted)" }}>{count || "—"}</span>
                ),
            },
            {
              title: "Title",
              dataIndex: "title",
              render: (title: string, row) => (
                <Space orientation="vertical" size={0}>
                  <span>{title}</span>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {row.price.trim() ? row.price : "Free"}
                    {row.condition ? ` · ${row.condition}` : ""}
                    {row.imageCount > 0 ? ` · ${row.imageCount} photos` : ""}
                  </Typography.Text>
                </Space>
              ),
            },
            {
              title: "Category",
              dataIndex: ["category", "name"],
              width: 140,
              render: (_: unknown, row) => row.category?.name ?? "—",
            },
            {
              title: "Status",
              dataIndex: "status",
              width: 120,
              render: (status: DeclutterListingRecord["status"]) => (
                <Tag color={statusColor(status)}>
                  {STATUS_OPTIONS.find((option) => option.value === status)
                    ?.label ?? status}
                </Tag>
              ),
            },
            {
              title: "For whom",
              dataIndex: "forWhom",
              width: 160,
              ellipsis: true,
              render: (value: string, row) =>
                (row.status === "RESERVED" || row.status === "GONE") &&
                value.trim() ? (
                  value
                ) : (
                  <span style={{ opacity: 0.45 }}>-</span>
                ),
            },
            {
              title: "Order",
              dataIndex: "sortOrder",
              width: 80,
            },
            {
              title: "Actions",
              key: "actions",
              width: 140,
              render: (_: unknown, row) => (
                <Space size={0}>
                  <Button
                    type="link"
                    icon={<EditOutlined />}
                    onClick={() => openEdit(row)}
                    aria-label="Edit listing"
                  />
                  <Link href={`/public/declutter/${row.id}`} target="_blank">
                    <Button
                      type="link"
                      icon={<ExportOutlined />}
                      aria-label="Preview listing"
                    />
                  </Link>
                  <Popconfirm
                    title="Delete this listing?"
                    okText="Delete"
                    cancelText="Cancel"
                    onConfirm={() => onDelete(row.id)}
                  >
                    <Button
                      type="link"
                      danger
                      icon={<DeleteOutlined />}
                      loading={pending}
                      aria-label="Delete listing"
                    />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </TableFrame>

      <Modal
        title={editing ? "Edit listing" : "Add listing"}
        open={open}
        onCancel={closeModal}
        onOk={() => form.submit()}
        confirmLoading={pending}
        okText={editing ? "Save" : "Create"}
        destroyOnHidden
        width="min(640px, calc(100vw - 24px))"
        styles={{
          body: {
            maxHeight: "min(70vh, 640px)",
            overflowY: "auto",
            paddingRight: 4,
          },
        }}
      >
        <Form
          form={form}
          layout="vertical"
          requiredMark="optional"
          onFinish={onSubmit}
          initialValues={emptyFormValues}
        >
          <Form.Item
            label="Photos (optional)"
            extra={
              editing
                ? "Upload or delete photos for this listing. New uploads are compressed first."
                : "Optional. Selected photos are compressed and uploaded after the listing is created."
            }
          >
            {editing ? (
              <DeclutterImagesPanel
                listingId={editing.id}
                listingTitle={editing.title}
                compact
                initialImages={editing.images}
              />
            ) : (
              <Upload
                accept="image/jpeg,image/png,image/webp,image/gif"
                listType="picture-card"
                multiple
                fileList={pendingFileList}
                beforeUpload={() => false}
                onChange={({ fileList }) => setPendingFileList(fileList)}
              >
                {pendingFileList.length >= 12 ? null : (
                  <button
                    type="button"
                    style={{
                      border: 0,
                      background: "none",
                      cursor: "pointer",
                      color: "var(--foreground)",
                    }}
                  >
                    <UploadOutlined />
                    <div style={{ marginTop: 8 }}>Add</div>
                  </button>
                )}
              </Upload>
            )}
          </Form.Item>
          {!editing && pendingFileList.length > 0 ? (
            <div style={{ marginTop: -8, marginBottom: 8 }}>
              <Button
                type="link"
                danger
                onClick={() => setPendingFileList([])}
                style={{ paddingInline: 0 }}
              >
                Clear selected photos
              </Button>
            </div>
          ) : null}

          <Form.Item
            label="Title"
            name="title"
            required
            rules={[
              {
                validator: (_, value: string) =>
                  value?.trim()
                    ? Promise.resolve()
                    : Promise.reject(new Error("Title is required")),
              },
            ]}
          >
            <Input placeholder="e.g. Desk lamp" />
          </Form.Item>
          <Form.Item label="Description" name="description">
            <Input.TextArea rows={4} placeholder="Details for buyers" />
          </Form.Item>
          <Space wrap style={{ width: "100%" }} styles={{ item: { flex: 1 } }}>
            <Form.Item label="Condition" name="condition" style={{ flex: 1 }}>
              <Input placeholder="Good / Fair" />
            </Form.Item>
            <Form.Item
              label="Price"
              name="price"
              style={{ flex: 1 }}
              extra="Leave blank for Free"
            >
              <Input placeholder="e.g. $50" />
            </Form.Item>
          </Space>
          <Form.Item label="Location note" name="locationNote">
            <Input placeholder="District, pickup only, etc." />
          </Form.Item>
          <Form.Item label="Contact note" name="contactNote">
            <Input.TextArea rows={2} placeholder="How to reach you" />
          </Form.Item>
          <Space wrap style={{ width: "100%" }} styles={{ item: { flex: 1 } }}>
            <Form.Item
              label="Status"
              name="status"
              required
              style={{ flex: 1, minWidth: 160 }}
            >
              <Select options={[...STATUS_OPTIONS]} />
            </Form.Item>
            {status === "RESERVED" || status === "GONE" ? (
              <Form.Item
                label="For whom"
                name="forWhom"
                style={{ flex: 1, minWidth: 180 }}
                extra={
                  status === "RESERVED"
                    ? "Who it is reserved for"
                    : "Who it went to"
                }
              >
                <Input placeholder="Name" maxLength={120} />
              </Form.Item>
            ) : null}
            <Form.Item
              label="Category"
              name="categoryId"
              style={{ flex: 1, minWidth: 180 }}
            >
              <Select
                allowClear
                placeholder="Optional"
                options={categories.map((category) => ({
                  value: category.id,
                  label: category.name,
                }))}
              />
            </Form.Item>
            <Form.Item
              label="Sort order"
              name="sortOrder"
              style={{ width: 120 }}
            >
              <InputNumber style={{ width: "100%" }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
