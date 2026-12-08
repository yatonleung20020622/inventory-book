"use client";

import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
} from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { TableFrame } from "@/components/table-frame";
import {
  deleteRiotId,
  upsertRiotId,
  type RiotIdRecord,
} from "@/lib/actions/riot-ids";
import {
  PLATFORM_REGION_OPTIONS,
  ROUTING_REGION_OPTIONS,
} from "@/lib/riot/regions";

type FormValues = {
  riotId: string;
  routingRegion: string;
  platformRegion: string;
  note: string;
};

const emptyForm: FormValues = {
  riotId: "",
  routingRegion: "asia",
  platformRegion: "tw2",
  note: "",
};

export function RiotIdsManager({ records }: { records: RiotIdRecord[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RiotIdRecord | null>(null);
  const [form] = Form.useForm<FormValues>();

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        riotId: editing.riotId,
        routingRegion: editing.routingRegion,
        platformRegion: editing.platformRegion,
        note: editing.note,
      });
      return;
    }
    form.setFieldsValue(emptyForm);
  }, [open, editing, form]);

  function closeModal() {
    setOpen(false);
    setEditing(null);
  }

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result = await upsertRiotId({
        id: editing?.id,
        riotId: values.riotId,
        routingRegion: values.routingRegion,
        platformRegion: values.platformRegion,
        note: values.note ?? "",
      });
      if (!result.ok) {
        message.error(result.message);
        return;
      }
      message.success(result.message);
      closeModal();
      router.refresh();
    });
  }

  function onDelete(id: string) {
    startTransition(async () => {
      const result = await deleteRiotId(id);
      if (!result.ok) {
        message.error(result.message);
        return;
      }
      message.success(result.message);
      router.refresh();
    });
  }

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ color: "var(--muted)", fontSize: 14 }}>
          Choose a Riot ID to open live rank and recent matches.
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          Add Riot ID
        </Button>
      </div>

      <TableFrame>
        <Table<RiotIdRecord>
          rowKey="id"
          dataSource={records}
          pagination={false}
          loading={pending}
          columns={[
            {
              title: "Riot ID",
              dataIndex: "riotId",
              render: (value: string, record) => (
                <Link href={`/lol/${record.id}`}>{value}</Link>
              ),
            },
            {
              title: "Routing",
              dataIndex: "routingRegion",
              width: 110,
            },
            {
              title: "Platform",
              dataIndex: "platformRegion",
              width: 110,
            },
            {
              title: "Note",
              dataIndex: "note",
              ellipsis: true,
            },
            {
              title: "",
              key: "actions",
              width: 160,
              render: (_, record) => (
                <Space>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setEditing(record);
                      setOpen(true);
                    }}
                  />
                  <Popconfirm
                    title="Delete this Riot ID?"
                    onConfirm={() => onDelete(record.id)}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                  <Link href={`/lol/${record.id}`}>
                    <Button size="small" type="link">
                      Stats
                    </Button>
                  </Link>
                </Space>
              ),
            },
          ]}
        />
      </TableFrame>

      <Modal
        title={editing ? "Edit Riot ID" : "Add Riot ID"}
        open={open}
        onCancel={closeModal}
        onOk={() => form.submit()}
        confirmLoading={pending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item
            name="riotId"
            label="Riot ID"
            rules={[{ required: true, message: "Required" }]}
            extra="Format: GameName#TAG"
          >
            <Input placeholder="Hide on bush#NA1" />
          </Form.Item>
          <Form.Item
            name="routingRegion"
            label="Routing region"
            rules={[{ required: true }]}
          >
            <Select
              options={ROUTING_REGION_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="platformRegion"
            label="Platform region"
            rules={[{ required: true }]}
          >
            <Select
              options={PLATFORM_REGION_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
            />
          </Form.Item>
          <Form.Item name="note" label="Note">
            <Input.TextArea rows={2} placeholder="Optional" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
