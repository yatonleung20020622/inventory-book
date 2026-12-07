"use client";

import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { TableFrame } from "@/components/table-frame";
import {
  deleteIncident,
  upsertIncident,
  type IncidentRecord,
} from "@/lib/actions/incidents";
import type { IncidentDatePrecision } from "@/lib/incident-date";

type IncidentFormValues = {
  title: string;
  description: string;
  precision: IncidentDatePrecision;
  when: Dayjs | null;
};

const emptyForm: IncidentFormValues = {
  title: "",
  description: "",
  precision: "DATE",
  when: null,
};

function pickerMode(precision: IncidentDatePrecision) {
  if (precision === "YEAR") return "year" as const;
  if (precision === "YEAR_MONTH") return "month" as const;
  return "date" as const;
}

function recordToWhen(record: IncidentRecord): Dayjs {
  if (record.precision === "YEAR") {
    return dayjs(`${record.year}-01-01`);
  }
  if (record.precision === "YEAR_MONTH") {
    return dayjs(
      `${record.year}-${String(record.month ?? 1).padStart(2, "0")}-01`,
    );
  }
  return dayjs(record.occursOn);
}

export function IncidentsManager({
  incidents,
}: {
  incidents: IncidentRecord[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<IncidentRecord | null>(null);
  const [form] = Form.useForm<IncidentFormValues>();
  const precision = Form.useWatch("precision", form) ?? "DATE";
  const [today, setToday] = useState(() => dayjs());

  useEffect(() => {
    setToday(dayjs());
    const id = window.setInterval(() => setToday(dayjs()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        title: editing.title,
        description: editing.description,
        precision: editing.precision,
        when: recordToWhen(editing),
      });
      return;
    }
    form.setFieldsValue(emptyForm);
  }, [open, editing, form]);

  function closeModal() {
    setOpen(false);
    setEditing(null);
  }

  function onSubmit(values: IncidentFormValues) {
    const when = values.when;
    if (!when) {
      message.error("Pick a future date.");
      return;
    }

    startTransition(async () => {
      const result = await upsertIncident({
        id: editing?.id,
        title: values.title,
        description: values.description ?? "",
        precision: values.precision,
        year: when.year(),
        month:
          values.precision === "YEAR" ? null : when.month() + 1,
        day: values.precision === "DATE" ? when.date() : null,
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
      const result = await deleteIncident(id);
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
          justifyContent: "space-between",
          marginBottom: 16,
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Incidents</h2>
          <p style={{ margin: "4px 0 0", color: "var(--muted)" }}>
            Upcoming events with a year, year+month, or full date — must be in
            the future.
          </p>
        </div>
        <Space wrap>
          <Link href="/incidents/board">
            <Button>Open board</Button>
          </Link>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            Add incident
          </Button>
        </Space>
      </div>

      <div
        style={{
          marginBottom: 16,
          padding: 20,
          borderRadius: 8,
          border: "1px solid var(--border-color)",
          background: "var(--page-bg)",
          maxWidth: 360,
        }}
      >
        <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 8 }}>
          Current date
        </div>
        <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>
          {today.format("YYYY-MM-DD")}
        </div>
        <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 8 }}>
          {today.format("dddd · MMMM D, YYYY")}
        </div>
      </div>

      <TableFrame>
        <Table
          rowKey="id"
          dataSource={incidents}
          pagination={{ pageSize: 20 }}
          columns={[
            {
              title: "Title",
              dataIndex: "title",
              render: (value: string, row) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{value}</div>
                  {row.description ? (
                    <div
                      style={{
                        color: "var(--muted)",
                        fontSize: 12,
                        marginTop: 4,
                        maxWidth: 360,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.description}
                    </div>
                  ) : null}
                </div>
              ),
            },
            {
              title: "When",
              key: "when",
              width: 220,
              render: (_, row) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{row.dateSummary}</div>
                  <div style={{ color: "var(--muted)", fontSize: 12 }}>
                    {row.dateDetail}
                  </div>
                </div>
              ),
            },
            {
              title: "Time left",
              key: "timeLeft",
              width: 180,
              render: (_, row) =>
                row.daysLeft < 0 ? (
                  <span style={{ color: "var(--muted)" }}>Passed</span>
                ) : (
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {row.daysLeft} {row.daysLeft === 1 ? "day" : "days"}
                    </div>
                    <div style={{ color: "var(--muted)", fontSize: 12 }}>
                      {row.weeksDaysLabel}
                    </div>
                  </div>
                ),
            },
            {
              title: "Actions",
              key: "actions",
              width: 100,
              render: (_, row) => (
                <Space size={0}>
                  <Button
                    type="link"
                    icon={<EditOutlined />}
                    aria-label="Edit incident"
                    onClick={() => {
                      setEditing(row);
                      setOpen(true);
                    }}
                  />
                  <Popconfirm
                    title="Delete this incident?"
                    okText="Delete"
                    cancelText="Cancel"
                    onConfirm={() => onDelete(row.id)}
                  >
                    <Button
                      type="link"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label="Delete incident"
                      loading={pending}
                    />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </TableFrame>

      <Modal
        title={editing ? "Edit incident" : "Add incident"}
        open={open}
        onCancel={closeModal}
        onOk={() => form.submit()}
        confirmLoading={pending}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onSubmit}
          initialValues={emptyForm}
        >
          <Form.Item
            name="title"
            label="Title"
            rules={[{ required: true, message: "Title is required" }]}
          >
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={4} maxLength={4000} />
          </Form.Item>
          <Form.Item
            name="precision"
            label="Date detail"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { value: "YEAR", label: "Year only" },
                { value: "YEAR_MONTH", label: "Year + month" },
                { value: "DATE", label: "Year + month + day" },
              ]}
              onChange={() => form.setFieldValue("when", null)}
            />
          </Form.Item>
          <Form.Item
            name="when"
            label="Date"
            rules={[{ required: true, message: "Pick a future date" }]}
          >
            <DatePicker
              style={{ width: "100%" }}
              picker={pickerMode(precision)}
              disabledDate={(current) => {
                if (!current) return false;
                const today = dayjs().startOf("day");
                if (precision === "YEAR") {
                  return !dayjs(`${current.year()}-01-01`).isAfter(today, "day");
                }
                if (precision === "YEAR_MONTH") {
                  return !current.startOf("month").isAfter(today, "day");
                }
                return !current.isAfter(today, "day");
              }}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
