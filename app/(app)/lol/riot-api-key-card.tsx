"use client";

import { App, Button, Form, Input, Space, Typography } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  getRiotApiConfig,
  upsertRiotApiKey,
  type RiotApiConfigRecord,
} from "@/lib/actions/riot-api-config";

export function RiotApiKeyCard() {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<RiotApiConfigRecord | null>(null);
  const [form] = Form.useForm<{ apiKey: string }>();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await getRiotApiConfig();
        if (!cancelled) {
          setConfig(next);
          form.setFieldsValue({ apiKey: next.rawKey });
        }
      } catch {
        if (!cancelled) {
          message.error("Failed to load Riot API key.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [form, message]);

  function onSave(values: { apiKey: string }) {
    startTransition(async () => {
      const result = await upsertRiotApiKey({ apiKey: values.apiKey ?? "" });
      if (!result.ok) {
        message.error(result.message);
        return;
      }
      message.success(result.message);
      const next = await getRiotApiConfig();
      setConfig(next);
      form.setFieldsValue({ apiKey: next.rawKey });
      router.refresh();
    });
  }

  return (
    <section
      style={{
        marginBottom: 24,
        padding: 16,
        borderRadius: 8,
        border: "1px solid var(--border-color)",
        background: "var(--page-bg)",
      }}
    >
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        Riot API key (admin)
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
        Development keys expire often. Update the key here when Riot returns
        401/403. Shared by all LoL lookups.
      </Typography.Paragraph>
      {config ? (
        <Typography.Paragraph style={{ marginBottom: 12 }}>
          Status:{" "}
          {config.hasKey ? (
            <>
              configured ({config.maskedKey})
              {config.updatedAt
                ? ` · updated ${new Date(config.updatedAt).toLocaleString()}`
                : null}
            </>
          ) : (
            "not set"
          )}
        </Typography.Paragraph>
      ) : null}
      <Form
        form={form}
        layout="vertical"
        onFinish={onSave}
        disabled={loading || pending}
        style={{ maxWidth: 520 }}
      >
        <Form.Item
          name="apiKey"
          label="API key"
          extra="Paste a key from developer.riotgames.com. Leave empty and save to clear."
        >
          <Input.Password placeholder="RGAPI-…" autoComplete="off" />
        </Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={pending}>
            Save key
          </Button>
        </Space>
      </Form>
    </section>
  );
}
