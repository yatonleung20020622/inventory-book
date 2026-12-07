"use client";

import {
  AppstoreOutlined,
  CloudServerOutlined,
  CompassOutlined,
  DashboardOutlined,
  DeleteOutlined,
  DisconnectOutlined,
  EnvironmentOutlined,
  ExportOutlined,
  HistoryOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  ScheduleOutlined,
  ShopOutlined,
  FileTextOutlined,
  HeartOutlined,
  TagsOutlined,
  TagOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Button, Drawer, Grid, Layout, Menu, Tooltip } from "antd";
import Text from "antd/es/typography/Text";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  PageAboveCardProvider,
  usePageCardless,
} from "@/components/page-above-card";
import { ThemeToggle } from "@/components/theme-toggle";

const { Sider, Content, Header, Footer } = Layout;
const { useBreakpoint } = Grid;

type AppShellProps = {
  email: string;
  username: string;
  role: "USER" | "ADMIN";
  signOutAction: () => Promise<void>;
  children: ReactNode;
};

const dashboardNavItem = {
  key: "/dashboard",
  icon: <DashboardOutlined />,
  label: "Dashboard",
};

const storageNavItem = {
  key: "/dashboard/storage",
  icon: <CloudServerOutlined />,
  label: "iDrive e2",
};

const trainingNavItems = [
  {
    key: "/training",
    icon: <ThunderboltOutlined />,
    label: "Training",
  },
  {
    key: "/training/exercises",
    icon: <UnorderedListOutlined />,
    label: "Exercises",
  },
];

const restNavItems = [
  {
    key: "/travel",
    icon: <CompassOutlined />,
    label: "Travel map",
  },
  {
    key: "/travel/places",
    icon: <UnorderedListOutlined />,
    label: "Travel places",
  },
  {
    key: "/travel/plans",
    icon: <ScheduleOutlined />,
    label: "Travel plans",
  },
  {
    key: "/sales",
    icon: <ShopOutlined />,
    label: "Selling now",
  },
  {
    key: "/sales/mine",
    icon: <TagOutlined />,
    label: "My posts",
  },
  {
    key: "/items",
    icon: <AppstoreOutlined />,
    label: "Items",
  },
  {
    key: "/lost",
    icon: <DisconnectOutlined />,
    label: "Lost",
  },
  {
    key: "/lent",
    icon: <ExportOutlined />,
    label: "Lent out",
  },
  {
    key: "/disposal",
    icon: <DeleteOutlined />,
    label: "Disposal",
  },
  {
    key: "/locations",
    icon: <EnvironmentOutlined />,
    label: "Locations",
  },
  {
    key: "/location-history",
    icon: <HistoryOutlined />,
    label: "Location history",
  },
  {
    key: "/categories",
    icon: <TagsOutlined />,
    label: "Categories",
  },
];

const cvCmsNavItem = {
  key: "/admin/cv",
  icon: <FileTextOutlined />,
  label: "CV CMS",
};

const declutterNavItem = {
  key: "/admin/declutter",
  icon: <HeartOutlined />,
  label: "Declutter CMS",
};

const adminNavItems = [
  {
    key: "/admin/users",
    icon: <TeamOutlined />,
    label: "Users",
  },
];

function buildNavItems(role: "USER" | "ADMIN") {
  // Admin: Dashboard → CV → Declutter → Training → Exercises → …
  // Others: Dashboard → Training → Exercises → …
  if (role !== "ADMIN") {
    return [
      dashboardNavItem,
      storageNavItem,
      ...trainingNavItems,
      ...restNavItems,
    ];
  }
  return [
    dashboardNavItem,
    storageNavItem,
    cvCmsNavItem,
    declutterNavItem,
    ...trainingNavItems,
    ...restNavItems,
    ...adminNavItems,
  ];
}

function SideNav({
  email,
  username,
  role,
  selectedKey,
  collapsed,
  onNavigate,
}: {
  email: string;
  username: string;
  role: "USER" | "ADMIN";
  selectedKey: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const profileActive = selectedKey === "/profile";
  const displayName = username.trim() || "Account";
  const navItems = buildNavItems(role);

  // Drawer already shows "Inventory Book" in its header; skip the brand row there.
  const hideBrand = Boolean(onNavigate);

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        overflow: "hidden",
      }}
    >
      {!hideBrand ? (
        <div
          style={{
            height: 64,
            margin: collapsed ? "0 8px" : "0 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "flex-start",
            overflow: "hidden",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <Link href="/dashboard" onClick={onNavigate}>
            <Text
              style={{
                color: "#fff",
                fontSize: collapsed ? 14 : 16,
                fontWeight: 600,
              }}
            >
              {collapsed ? "IB" : "Inventory Book"}
            </Text>
          </Link>
        </div>
      ) : null}

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={
            selectedKey === "/profile" ? [] : selectedKey ? [selectedKey] : []
          }
          items={navItems.flatMap((item) => {
            const menuItem = {
              ...item,
              label: (
                <Link href={item.key} onClick={onNavigate}>
                  {item.label}
                </Link>
              ),
            };
            // Group breaks: Dashboard+Storage | CV | Declutter | Training | Travel | Selling | Items… | Users
            if (
              item.key === "/dashboard/storage" ||
              item.key === "/admin/cv" ||
              item.key === "/admin/declutter" ||
              item.key === "/training/exercises" ||
              item.key === "/travel/plans" ||
              item.key === "/sales/mine" ||
              (item.key === "/categories" && role === "ADMIN")
            ) {
              return [
                menuItem,
                { type: "divider" as const, key: `${item.key}-divider` },
              ];
            }
            return [menuItem];
          })}
          style={{
            borderInlineEnd: 0,
            background: "transparent",
          }}
        />
      </div>

      <div
        style={{
          flexShrink: 0,
          padding: collapsed ? "12px 8px" : "12px 12px",
          paddingBottom: "max(12px, env(safe-area-inset-bottom))",
          borderTop: "1px solid rgba(255,255,255,0.12)",
          background: "var(--sider-bg)",
        }}
      >
        <Tooltip
          title={email}
          placement="right"
          getPopupContainer={(trigger) =>
            trigger.parentElement ?? document.body
          }
        >
          <Link
            href="/profile"
            onClick={onNavigate}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: collapsed ? "center" : "flex-start",
              gap: 10,
              padding: collapsed ? "10px 0" : "10px 12px",
              borderRadius: 8,
              background: profileActive
                ? "rgba(22, 119, 255, 0.85)"
                : "transparent",
              color: "#fff",
              textDecoration: "none",
              overflow: "hidden",
            }}
          >
            <UserOutlined style={{ fontSize: 16, flexShrink: 0 }} />
            {!collapsed ? (
              <Text
                style={{
                  color: "#fff",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                {displayName}
              </Text>
            ) : null}
          </Link>
        </Tooltip>
      </div>
    </div>
  );
}

function PageContentFrame({
  isMobile,
  children,
}: {
  isMobile: boolean;
  children: ReactNode;
}) {
  const cardless = usePageCardless();

  if (cardless) {
    return (
      <div
        style={{
          minWidth: 0,
          maxWidth: "100%",
          color: "var(--foreground)",
        }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      style={{
        background: "var(--card-bg)",
        padding: isMobile ? 14 : 24,
        borderRadius: 8,
        minWidth: 0,
        maxWidth: "100%",
        color: "var(--foreground)",
      }}
    >
      {children}
    </div>
  );
}

export function AppShell({
  email,
  username,
  role,
  signOutAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const screens = useBreakpoint();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isMobile = mounted ? !screens.lg : false;
  const navItems = buildNavItems(role);

  const selectedKey = pathname.startsWith("/profile")
    ? "/profile"
    : ([...navItems]
      .sort((a, b) => b.key.length - a.key.length)
      .find(
        (item) =>
          pathname === item.key || pathname.startsWith(`${item.key}/`),
      )?.key ?? "/dashboard");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMobile) {
      setDrawerOpen(false);
    }
  }, [isMobile]);

  return (
    <Layout
      style={{
        height: "100dvh",
        maxHeight: "100dvh",
        overflow: "hidden",
      }}
    >
      {!isMobile ? (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          trigger={null}
          width={220}
          collapsedWidth={80}
          style={{ background: "var(--sider-bg)", height: "100%", overflow: "auto" }}
        >
          <div style={{ height: "100%" }}>
            <SideNav
              email={email}
              username={username}
              role={role}
              selectedKey={selectedKey}
              collapsed={collapsed}
            />
          </div>
        </Sider>
      ) : null}

      <Drawer
        placement="left"
        open={isMobile && drawerOpen}
        onClose={() => setDrawerOpen(false)}
        size={240}
        styles={{
          body: {
            padding: 0,
            background: "var(--sider-bg)",
            height: "100%",
            display: "flex",
            flexDirection: "column",
          },
          header: {
            background: "var(--sider-bg)",
            borderBottom: "1px solid rgba(255,255,255,0.12)",
          },
        }}
        title={
          <Text style={{ color: "#fff", fontWeight: 600 }}>Inventory Book</Text>
        }
        closeIcon={<span style={{ color: "#fff" }}>×</span>}
      >
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <SideNav
            email={email}
            username={username}
            role={role}
            selectedKey={selectedKey}
            onNavigate={() => setDrawerOpen(false)}
          />
        </div>
      </Drawer>

      <Layout style={{ minHeight: 0, minWidth: 0, overflow: "hidden" }}>
        <Header
          style={{
            background: "var(--header-bg)",
            paddingInline: isMobile ? 12 : 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            borderBottom: "1px solid var(--border-color)",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {isMobile ? (
              <Button
                type="text"
                aria-label="Open navigation"
                icon={<MenuOutlined />}
                onClick={() => setDrawerOpen(true)}
              />
            ) : (
              <Button
                type="text"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={() => setCollapsed((value) => !value)}
              />
            )}
            {isMobile ? (
              <Text strong style={{ color: "var(--foreground)" }}>
                Inventory Book
              </Text>
            ) : null}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: isMobile ? 4 : 12,
              minWidth: 0,
            }}
          >
            <ThemeToggle />
            <form action={signOutAction}>
              <Button
                htmlType="submit"
                icon={<LogoutOutlined />}
                aria-label="Sign out"
              >
                {isMobile ? null : "Sign out"}
              </Button>
            </form>
          </div>
        </Header>
        <Content
          style={{
            padding: isMobile ? 12 : 24,
            background: "var(--page-bg)",
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflow: "auto",
          }}
        >
          <PageAboveCardProvider>
            <PageContentFrame isMobile={Boolean(isMobile)}>
              {children}
            </PageContentFrame>
          </PageAboveCardProvider>
        </Content>
        <Footer
          style={{
            textAlign: "center",
            background: "var(--page-bg)",
            color: "var(--muted)",
            padding: "12px 24px 20px",
            fontSize: 13,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "0 10px",
              rowGap: 6,
            }}
          >
            <Link href="/terms" style={{ color: "var(--muted)" }}>
              Terms
            </Link>
            <span aria-hidden style={{ opacity: 0.45 }}>
              |
            </span>
            <Link href="/privacy" style={{ color: "var(--muted)" }}>
              Privacy
            </Link>
            <span aria-hidden style={{ opacity: 0.45 }}>
              |
            </span>
            <span>Created by AndrewL. All rights reserved.</span>
          </div>
        </Footer>
      </Layout>
    </Layout>
  );
}
