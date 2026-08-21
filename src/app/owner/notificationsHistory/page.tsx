"use client";

import { useState, useEffect } from "react";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/th";
import {
  Button,
  Input,
  Select,
  Table,
  Tag,
  Tooltip,
  Popconfirm,
  Badge,
  message,
  Empty,
  Segmented,
  Drawer,
  Divider,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  BellOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EyeOutlined,
  ClearOutlined,
  FilterOutlined,
  ClockCircleOutlined,
  ShoppingCartOutlined,
  ExperimentOutlined,
  UserOutlined,
  DollarOutlined,
} from "@ant-design/icons";

dayjs.extend(relativeTime);
dayjs.locale("th");

// --- Types ---

type NotifType   = "warning" | "info" | "success" | "error";
type NotifModule = "order" | "ingredient" | "production" | "employee" | "finance" | "system";
type TabFilter   = "all" | "unread" | "read";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotifType;
  module: NotifModule;
  read: boolean;
  createdAt: string;
  link?: string;
}

// --- Constants ---

const TYPE_CONFIG: Record<NotifType, { label: string; color: string; antColor: string; icon: React.ReactNode }> = {
  warning: { label: "แจ้งเตือน",  color: "#b45309", antColor: "warning", icon: <WarningOutlined />       },
  info:    { label: "ข้อมูล",     color: "#1d4ed8", antColor: "processing",icon: <InfoCircleOutlined />   },
  success: { label: "สำเร็จ",     color: "#15803d", antColor: "success", icon: <CheckCircleOutlined />    },
  error:   { label: "ข้อผิดพลาด",color: "#dc2626", antColor: "error",   icon: <WarningOutlined />        },
};

const MODULE_CONFIG: Record<NotifModule, { label: string; icon: React.ReactNode; color: string }> = {
  order:      { label: "คำสั่งซื้อ",  icon: <ShoppingCartOutlined />, color: "#3b82f6" },
  ingredient: { label: "วัตถุดิบ",    icon: <ExperimentOutlined />,   color: "#f59e0b" },
  production: { label: "การผลิต",     icon: <ClockCircleOutlined />,  color: "#8b5cf6" },
  employee:   { label: "พนักงาน",     icon: <UserOutlined />,         color: "#10b981" },
  finance:    { label: "การเงิน",     icon: <DollarOutlined />,       color: "#ef4444" },
  system:     { label: "ระบบ",        icon: <BellOutlined />,         color: "#64748b" },
};

const MODULE_OPTIONS = [
  { value: "all",        label: "ทุกโมดูล"    },
  { value: "order",      label: "คำสั่งซื้อ"  },
  { value: "ingredient", label: "วัตถุดิบ"    },
  { value: "production", label: "การผลิต"     },
  { value: "employee",   label: "พนักงาน"     },
  { value: "finance",    label: "การเงิน"     },
  { value: "system",     label: "ระบบ"        },
];

const TYPE_OPTIONS = [
  { value: "all",     label: "ทุกประเภท"   },
  { value: "warning", label: "แจ้งเตือน"   },
  { value: "info",    label: "ข้อมูล"      },
  { value: "success", label: "สำเร็จ"      },
  { value: "error",   label: "ข้อผิดพลาด"  },
];

// --- API mapping ---

interface RawApiNotification {
  _id: string;
  title: string;
  message: string;
  type: NotifType;
  module: NotifModule;
  is_read: boolean;
  link?: string | null;
  created_at: string;
}

function mapApiNotification(raw: RawApiNotification): Notification {
  return {
    id: raw._id,
    title: raw.title,
    message: raw.message,
    type: raw.type,
    module: raw.module,
    read: raw.is_read,
    createdAt: raw.created_at,
    link: raw.link ?? undefined,
  };
}

// --- Stat card ---

function StatCard({ label, value, color, icon }: {
  label: string; value: number; color: string; icon: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3 flex items-center gap-3">
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
        style={{ background: `${color}15`, color }}
      >
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-xl font-semibold text-slate-800">{value}</p>
      </div>
    </div>
  );
}

// --- Notification detail drawer ---

function NotifDrawer({ notif, open, onClose }: {
  notif: Notification | null; open: boolean; onClose: () => void;
}) {
  if (!notif) return null;
  const typeCfg   = TYPE_CONFIG[notif.type];
  const moduleCfg = MODULE_CONFIG[notif.module];

  return (
    <Drawer
      title="รายละเอียดการแจ้งเตือน"
      open={open}
      onClose={onClose}
      size={380}
      footer={
        notif.link ? (
          <Button
            type="primary"
            block
            href={notif.link}
            className="!bg-slate-800 !border-slate-800"
          >
            ไปที่รายการ →
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-4">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center text-xl"
          style={{ background: `${typeCfg.color}15`, color: typeCfg.color }}
        >
          {typeCfg.icon}
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-800 mb-1">{notif.title}</p>
          <p className="text-xs text-slate-500 leading-relaxed">{notif.message}</p>
        </div>

        <Divider className="!my-0" />

        <div className="flex flex-col gap-2.5">
          {[
            { label: "ประเภท",  value: <Tag color={typeCfg.antColor}>{typeCfg.label}</Tag> },
            { label: "โมดูล",   value: <Tag icon={moduleCfg.icon} color="default">{moduleCfg.label}</Tag> },
            { label: "สถานะ",   value: notif.read
              ? <Tag color="success">อ่านแล้ว</Tag>
              : <Tag color="processing">ยังไม่ได้อ่าน</Tag> },
            { label: "เวลา",    value: <span className="text-xs text-slate-500">{dayjs(notif.createdAt).format("D MMM YYYY HH:mm น.")}</span> },
            { label: "ผ่านมา",  value: <span className="text-xs text-slate-500">{dayjs(notif.createdAt).fromNow()}</span> },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-xs text-slate-400 w-20">{label}</span>
              {value}
            </div>
          ))}
        </div>
      </div>
    </Drawer>
  );
}

// --- Main Page ---

export default function NotificationHistoryPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab]           = useState<TabFilter>("all");
  const [search, setSearch]     = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [typeFilter, setTypeFilter]     = useState("all");
  const [selectedNotif, setSelectedNotif] = useState<Notification | null>(null);
  const [drawerOpen, setDrawerOpen]       = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/notifications?limit=200");
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (!cancelled) setNotifications(json.data.map(mapApiNotification));
      } catch {
        if (!cancelled) messageApi.error("โหลดข้อมูลการแจ้งเตือนไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Filters ---

  const filtered = notifications.filter((n) => {
    const matchTab    = tab === "all" || (tab === "read" ? n.read : !n.read);
    const matchSearch = n.title.toLowerCase().includes(search.toLowerCase()) ||
                        n.message.toLowerCase().includes(search.toLowerCase());
    const matchModule = moduleFilter === "all" || n.module === moduleFilter;
    const matchType   = typeFilter   === "all" || n.type   === typeFilter;
    return matchTab && matchSearch && matchModule && matchType;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  // --- Handlers ---

  const markRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => n.id === id ? { ...n, read: true } : n)
    );
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_read: true }),
      });
      if (!res.ok) throw new Error();
    } catch {
      // ไม่ต้อง revert — แค่ mark-as-read พลาดไม่กระทบข้อมูลสำคัญ ปล่อยให้ผู้ใช้เห็นค่าที่ตั้งใจไว้
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await Promise.all(unread.map((n) =>
        fetch(`/api/notifications/${n.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_read: true }),
        })
      ));
      messageApi.success("ทำเครื่องหมายอ่านแล้วทั้งหมด");
    } catch {
      messageApi.error("อัปเดตบางรายการไม่สำเร็จ");
    }
  };

  const deleteNotif = async (id: string) => {
    const prev = notifications;
    setNotifications((p) => p.filter((n) => n.id !== id));
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      messageApi.success("ลบการแจ้งเตือนเรียบร้อยแล้ว");
    } catch {
      setNotifications(prev);
      messageApi.error("ลบการแจ้งเตือนไม่สำเร็จ");
    }
  };

  const deleteSelected = async () => {
    const prev = notifications;
    const ids = [...selectedRowKeys] as string[];
    setNotifications((p) => p.filter((n) => !ids.includes(n.id)));
    setSelectedRowKeys([]);
    try {
      await Promise.all(ids.map((id) => fetch(`/api/notifications/${id}`, { method: "DELETE" })));
      messageApi.success(`ลบ ${ids.length} รายการเรียบร้อยแล้ว`);
    } catch {
      setNotifications(prev);
      messageApi.error("ลบรายการที่เลือกไม่สำเร็จ");
    }
  };

  const clearAll = async () => {
    const prev = notifications;
    const ids = prev.map((n) => n.id);
    setNotifications([]);
    try {
      await Promise.all(ids.map((id) => fetch(`/api/notifications/${id}`, { method: "DELETE" })));
      messageApi.success("ลบการแจ้งเตือนทั้งหมดแล้ว");
    } catch {
      setNotifications(prev);
      messageApi.error("ลบการแจ้งเตือนทั้งหมดไม่สำเร็จ");
    }
  };

  const openDetail = (notif: Notification) => {
    markRead(notif.id);
    setSelectedNotif(notif);
    setDrawerOpen(true);
  };

  // --- Table columns ---

  const columns: ColumnsType<Notification> = [
    {
      title: "",
      key: "status",
      width: 8,
      render: (_: unknown, record: Notification) => (
        <div className="flex justify-center">
          {!record.read && (
            <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
          )}
        </div>
      ),
    },
    {
      title: "ประเภท",
      key: "type",
      width: 48,
      render: (_: unknown, record: Notification) => {
        const cfg = TYPE_CONFIG[record.type];
        return (
          <Tooltip title={cfg.label}>
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-sm"
              style={{ background: `${cfg.color}15`, color: cfg.color }}
              aria-label={cfg.label}
            >
              {cfg.icon}
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: "รายการ",
      key: "content",
      render: (_: unknown, record: Notification) => (
        <div
          className="cursor-pointer"
          onClick={() => openDetail(record)}
          role="button"
          aria-label={`ดูรายละเอียด: ${record.title}`}
        >
          <p className={`text-xs mb-0.5 ${record.read ? "text-slate-600 font-normal" : "text-slate-800 font-semibold"}`}>
            {record.title}
          </p>
          <p className="text-xs text-slate-400 line-clamp-1">{record.message}</p>
        </div>
      ),
    },
    {
      title: "โมดูล",
      key: "module",
      width: 110,
      render: (_: unknown, record: Notification) => {
        const cfg = MODULE_CONFIG[record.module];
        return (
          <Tag
            icon={cfg.icon}
            className="!text-xs !py-0 !leading-5"
            style={{ color: cfg.color, background: `${cfg.color}12`, borderColor: `${cfg.color}30` }}
          >
            {cfg.label}
          </Tag>
        );
      },
    },
    {
      title: "เวลา",
      key: "time",
      width: 110,
      render: (_: unknown, record: Notification) => (
        <Tooltip title={dayjs(record.createdAt).format("D MMM YYYY HH:mm น.")}>
          <span className="text-xs text-slate-400 whitespace-nowrap">
            {dayjs(record.createdAt).fromNow()}
          </span>
        </Tooltip>
      ),
    },
    {
      title: "สถานะ",
      key: "read",
      width: 90,
      render: (_: unknown, record: Notification) => (
        <Tag
          color={record.read ? "default" : "processing"}
          className="!text-xs !py-0 !leading-5"
        >
          {record.read ? "อ่านแล้ว" : "ยังไม่ได้อ่าน"}
        </Tag>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 80,
      render: (_: unknown, record: Notification) => (
        <div className="flex items-center gap-1 justify-end">
          <Tooltip title="ดูรายละเอียด">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => openDetail(record)}
              className="!text-slate-400 hover:!text-slate-700"
              aria-label="ดูรายละเอียด"
            />
          </Tooltip>
          <Popconfirm
            title="ลบการแจ้งเตือน?"
            onConfirm={() => deleteNotif(record.id)}
            okText="ลบ"
            cancelText="ยกเลิก"
            okButtonProps={{ danger: true }}
          >
            <Button
              type="text"
              size="small"
              icon={<DeleteOutlined />}
              className="!text-slate-400 hover:!text-red-500"
              aria-label="ลบการแจ้งเตือน"
            />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      {contextHolder}

      {/* ===== Notification History Content ===== */}

      {/* Header */}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-base font-semibold text-slate-800">ประวัติการแจ้งเตือน</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            ประวัติการแจ้งเตือนทั้งหมด {notifications.length} รายการ
            {unreadCount > 0 && (
              <span className="ml-1 text-blue-500">({unreadCount} ยังไม่ได้อ่าน)</span>
            )}
          </p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          {unreadCount > 0 && (
            <Button
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={markAllRead}
              className="!text-xs !h-8"
            >
              อ่านทั้งหมด
            </Button>
          )}
          <Popconfirm
            title="ลบการแจ้งเตือนทั้งหมด?"
            description="การกระทำนี้ไม่สามารถย้อนกลับได้"
            onConfirm={clearAll}
            okText="ลบทั้งหมด"
            cancelText="ยกเลิก"
            okButtonProps={{ danger: true }}
          >
            <Button
              size="small"
              danger
              icon={<ClearOutlined />}
              className="!text-xs !h-8"
            >
              ล้างทั้งหมด
            </Button>
          </Popconfirm>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="ทั้งหมด"          value={notifications.length}                            color="#64748b" icon={<BellOutlined />}         />
        <StatCard label="ยังไม่ได้อ่าน"   value={unreadCount}                                    color="#3b82f6" icon={<InfoCircleOutlined />}     />
        <StatCard label="แจ้งเตือน"        value={notifications.filter(n=>n.type==="warning").length} color="#f59e0b" icon={<WarningOutlined />}    />
        <StatCard label="ข้อผิดพลาด"      value={notifications.filter(n=>n.type==="error").length}   color="#ef4444" icon={<WarningOutlined />}    />
      </div>

      {/* Table card */}
      <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">

        {/* Toolbar */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 flex-wrap">
          <Segmented
            size="small"
            value={tab}
            onChange={(v) => setTab(v as TabFilter)}
            options={[
              { label: `ทั้งหมด (${notifications.length})`,         value: "all"    },
              { label: <Badge count={unreadCount} size="small" offset={[6,-2]}>ยังไม่อ่าน</Badge>, value: "unread" },
              { label: `อ่านแล้ว (${notifications.filter(n=>n.read).length})`, value: "read"   },
            ]}
          />

          <Input.Search
            placeholder="ค้นหาการแจ้งเตือน..."
            size="small"
            className="!w-52"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            allowClear
          />

          <Select
            size="small"
            value={moduleFilter}
            onChange={setModuleFilter}
            className="!w-36"
            options={MODULE_OPTIONS}
            suffixIcon={<FilterOutlined className="text-xs" />}
          />

          <Select
            size="small"
            value={typeFilter}
            onChange={setTypeFilter}
            className="!w-36"
            options={TYPE_OPTIONS}
          />

          {selectedRowKeys.length > 0 && (
            <Popconfirm
              title={`ลบ ${selectedRowKeys.length} รายการที่เลือก?`}
              onConfirm={deleteSelected}
              okText="ลบ"
              cancelText="ยกเลิก"
              okButtonProps={{ danger: true }}
            >
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                className="!text-xs ml-auto"
              >
                ลบที่เลือก ({selectedRowKeys.length})
              </Button>
            </Popconfirm>
          )}
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400">กำลังโหลดข้อมูล...</div>
        ) : filtered.length === 0 ? (
          <Empty description="ไม่พบการแจ้งเตือน" className="py-16" />
        ) : (
          <Table
            columns={columns}
            dataSource={filtered}
            rowKey="id"
            size="small"
            pagination={{ pageSize: 10, size: "small" }}
            rowSelection={{
              selectedRowKeys,
              onChange: setSelectedRowKeys,
            }}
            rowClassName={(record) =>
              !record.read ? "!bg-blue-50/40 hover:!bg-blue-50" : "hover:!bg-slate-50"
            }
            scroll={{ x: 640 }}
          />
        )}
      </div>

      {/* Notification detail drawer */}
      <NotifDrawer
        notif={selectedNotif}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />

    </>
  );
}