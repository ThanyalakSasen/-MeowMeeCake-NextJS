"use client";

import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/th";
import {
  Select,
  Tag,
  Tooltip,
  Drawer,
  Divider,
  DatePicker,
  Button,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlusCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  FileSearchOutlined,
  MoreOutlined,
  DownloadOutlined,
  ClockCircleOutlined,
  GlobalOutlined,
} from "@ant-design/icons";
import DataTable, { DataTableAction } from "@/app/components/table";
import { ENTITY_LABELS_TH } from "@/lib/entityLabels";
import { computeFieldDiff, FieldDiff } from "@/lib/fieldLabels";
import { exportToCsv, forceText } from "@/lib/exportCsv";

dayjs.extend(relativeTime);
dayjs.locale("th");

// --- Types ---
// โครงสร้างอ้างอิงจาก src/models/userLogModel.ts

type ActionType = "CREATE" | "READ" | "UPDATE" | "DELETE" | "OTHER";

interface EmployeeLog {
  id: string;
  user_id: string;
  user_fullname: string;
  role_label: string;
  action: string;
  action_type: ActionType;
  entity: string | null;
  entity_id: string | null;
  ip_address: string | null;
  changes: FieldDiff[];
  created_at: string;
}

// --- Constants ---

const ACTION_TYPE_CONFIG: Record<
  ActionType,
  { label: string; color: string; antColor: string; icon: React.ReactNode }
> = {
  CREATE: { label: "สร้างข้อมูล", color: "#15803d", antColor: "success", icon: <PlusCircleOutlined /> },
  READ: { label: "เข้าดูข้อมูล", color: "#475569", antColor: "default", icon: <FileSearchOutlined /> },
  UPDATE: { label: "แก้ไขข้อมูล", color: "#b45309", antColor: "warning", icon: <EditOutlined /> },
  DELETE: { label: "ลบข้อมูล", color: "#dc2626", antColor: "error", icon: <DeleteOutlined /> },
  OTHER: { label: "อื่นๆ", color: "#7c3aed", antColor: "purple", icon: <MoreOutlined /> },
};

const ACTION_TYPE_OPTIONS = [
  { value: "all", label: "ทุกประเภท" },
  { value: "CREATE", label: "สร้างข้อมูล" },
  { value: "READ", label: "เข้าดูข้อมูล" },
  { value: "UPDATE", label: "แก้ไขข้อมูล" },
  { value: "DELETE", label: "ลบข้อมูล" },
  { value: "OTHER", label: "อื่นๆ" },
];

// --- API mapping ---

interface RawApiLog {
  _id: string;
  user_id: string;
  action: string;
  action_type: ActionType;
  entity?: string | null;
  entity_id?: string | null;
  ip_address?: string | null;
  before?: unknown;
  after?: unknown;
  created_at: string;
}

function mapApiLog(raw: RawApiLog, userMap: Map<string, string>, roleMap: Map<string, string>): EmployeeLog {
  return {
    id: raw._id,
    user_id: raw.user_id,
    user_fullname: userMap.get(raw.user_id) ?? "(ไม่ทราบผู้ใช้)",
    role_label: roleMap.get(raw.user_id) ?? "—",
    action: raw.action,
    action_type: raw.action_type,
    entity: raw.entity ?? null,
    entity_id: raw.entity_id ?? null,
    ip_address: raw.ip_address ?? null,
    changes: computeFieldDiff(raw.before, raw.after),
    created_at: raw.created_at,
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
        <p className="text-xl font-semibold text-brown-800">{value}</p>
      </div>
    </div>
  );
}

// --- Detail drawer ---

function LogDetailDrawer({ log, open, onClose }: {
  log: EmployeeLog | null; open: boolean; onClose: () => void;
}) {
  if (!log) return null;
  const cfg = ACTION_TYPE_CONFIG[log.action_type];
  const entityLabel = log.entity ? (ENTITY_LABELS_TH[log.entity] ?? log.entity) : null;

  return (
    <Drawer title="รายละเอียดการทำงาน" open={open} onClose={onClose} size={380}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-semibold flex-shrink-0"
            style={{ background: "#f1f5f9", color: "#334155" }}
          >
            {log.user_fullname.charAt(0)}
          </div>
          <div>
            <p className="text-sm font-semibold text-brown-800">{log.user_fullname}</p>
            <p className="text-xs text-slate-400">{log.role_label}</p>
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex flex-col gap-2.5">
          {[
            { label: "การกระทำ", value: <span className="text-xs text-slate-700">{log.action}</span> },
            { label: "ประเภท", value: <Tag color={cfg.antColor} icon={cfg.icon}>{cfg.label}</Tag> },
            { label: "ข้อมูลที่เกี่ยวข้อง", value: entityLabel
              ? <span className="text-xs text-slate-600">{entityLabel} · <span className="font-mono text-slate-400">{log.entity_id}</span></span>
              : <span className="text-xs text-slate-400">— ไม่มี —</span> },
            { label: "IP Address", value: <span className="text-xs text-slate-500 font-mono">{log.ip_address ?? "—"}</span> },
            { label: "เวลา", value: <span className="text-xs text-slate-500">{dayjs(log.created_at).format("D MMM YYYY HH:mm น.")}</span> },
            { label: "ผ่านมา", value: <span className="text-xs text-slate-500">{dayjs(log.created_at).fromNow()}</span> },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-2">
              <span className="text-xs text-slate-400 w-28 flex-shrink-0 pt-0.5">{label}</span>
              <div className="flex-1 text-right">{value}</div>
            </div>
          ))}
        </div>

        {log.changes && log.changes.length > 0 && (
          <>
            <Divider className="!my-0" />
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                {log.changes[0]?.isCreateOnly ? "ข้อมูลที่สร้าง" : log.changes[0]?.isDeleteOnly ? "ข้อมูลที่ถูกลบ" : "การเปลี่ยนแปลงข้อมูล"}
              </p>
              <div className="flex flex-col gap-2">
                {log.changes.map((c) => (
                  <div key={c.key} className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                    <p className="text-xs text-slate-400 mb-1">{c.label}</p>
                    {c.isCreateOnly ? (
                      <p className="text-xs text-green-700 font-medium break-words">{c.after}</p>
                    ) : c.isDeleteOnly ? (
                      <p className="text-xs text-red-500 line-through decoration-red-300 break-words">{c.before}</p>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs flex-wrap">
                        <span className="text-red-500 line-through decoration-red-300 break-words">{c.before}</span>
                        <span className="text-slate-300 flex-shrink-0">→</span>
                        <span className="text-green-700 font-medium break-words">{c.after}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}

// --- Main Page ---

export default function UserLogPage() {
  const [logs, setLogs] = useState<EmployeeLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [actionTypeFilter, setActionTypeFilter] = useState("all");
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [selectedLog, setSelectedLog] = useState<EmployeeLog | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [logRes, userRes, roleRes] = await Promise.all([
          fetch("/api/user-logs?limit=200"),
          fetch("/api/users?limit=200"),
          fetch("/api/roles?limit=50"),
        ]);
        if (!logRes.ok || !userRes.ok || !roleRes.ok) throw new Error();
        const [logJson, userJson, roleJson] = await Promise.all([logRes.json(), userRes.json(), roleRes.json()]);
        if (cancelled) return;
        const roleNameMap = new Map<string, string>(
          roleJson.data.map((r: { _id: string; role_name: string }) => [r._id, r.role_name])
        );
        const userMap = new Map<string, string>(
          userJson.data.map((u: { _id: string; user_fullname?: string }) => [u._id, u.user_fullname ?? "(ไม่ทราบชื่อ)"])
        );
        const roleMap = new Map<string, string>(
          userJson.data.map((u: { _id: string; role_id: string }) => [u._id, roleNameMap.get(u.role_id) ?? "—"])
        );
        setLogs(logJson.data.map((l: RawApiLog) => mapApiLog(l, userMap, roleMap)));
      } catch {
        // เงียบไว้ — โชว์ empty state แทนแค่พอ ไม่ใช่ฟีเจอร์หลักของหน้านี้
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const employeeOptions = useMemo(() => {
    const names = Array.from(new Set(logs.map((l) => l.user_fullname)));
    return [
      { value: "all", label: "พนักงานทั้งหมด" },
      ...names.map((n) => ({ value: n, label: n })),
    ];
  }, [logs]);

  // การค้นหาข้อความ (ชื่อพนักงาน/การกระทำ) ให้ DataTable จัดการเองผ่าน searchFields
  const filtered = useMemo(() => logs.filter((l) => {
    const matchEmployee = employeeFilter === "all" || l.user_fullname === employeeFilter;
    const matchType = actionTypeFilter === "all" || l.action_type === actionTypeFilter;
    const matchDate = !dateRange || (
      dayjs(l.created_at).isAfter(dateRange[0].startOf("day")) &&
      dayjs(l.created_at).isBefore(dateRange[1].endOf("day"))
    );
    return matchEmployee && matchType && matchDate;
  }), [logs, employeeFilter, actionTypeFilter, dateRange]);

  const todayCount = logs.filter((l) => dayjs(l.created_at).isSame(dayjs(), "day")).length;
  const updateCount = logs.filter((l) => l.action_type === "UPDATE").length;
  const deleteCount = logs.filter((l) => l.action_type === "DELETE").length;

  const openDetail = (log: EmployeeLog) => {
    setSelectedLog(log);
    setDrawerOpen(true);
  };

  // --- Export บันทึกการทำงาน (CSV) ตามตัวกรองที่แสดงอยู่บนหน้าจอ ---
  const handleExport = () => {
    if (filtered.length === 0) {
      messageApi.info("ไม่มีข้อมูลให้ Export ในตัวกรองนี้");
      return;
    }
    const headers = ["วันที่-เวลา", "พนักงาน", "ตำแหน่ง", "ประเภท", "การกระทำ", "ประเภทข้อมูล", "รหัสอ้างอิง", "IP Address", "รายละเอียดการเปลี่ยนแปลง"];
    const rows = filtered.map((l) => [
      forceText(dayjs(l.created_at).format("DD/MM/YYYY HH:mm")),
      l.user_fullname,
      l.role_label,
      ACTION_TYPE_CONFIG[l.action_type].label,
      l.action,
      l.entity ? (ENTITY_LABELS_TH[l.entity] ?? l.entity) : "",
      l.entity_id ?? "",
      l.ip_address ?? "",
      l.changes
        .map((c) => c.isCreateOnly ? `${c.label}: ${c.after}` : c.isDeleteOnly ? `${c.label}: ลบ (${c.before})` : `${c.label}: ${c.before} → ${c.after}`)
        .join("; "),
    ]);
    exportToCsv(`บันทึกการทำงานพนักงาน_${dayjs().format("YYYYMMDD")}`, headers, rows);
    messageApi.success(`Export บันทึกการทำงาน ${filtered.length} รายการเรียบร้อยแล้ว`);
  };

  const columns: ColumnsType<EmployeeLog> = [
    {
      title: "เวลา", key: "created_at", width: 130,
      sorter: (a, b) => dayjs(a.created_at).valueOf() - dayjs(b.created_at).valueOf(),
      defaultSortOrder: "descend",
      render: (_, r) => (
        <Tooltip title={dayjs(r.created_at).format("D MMM YYYY HH:mm น.")}>
          <div className="flex items-center gap-1 text-xs text-slate-400 whitespace-nowrap">
            <ClockCircleOutlined className="text-xs" />
            {dayjs(r.created_at).fromNow()}
          </div>
        </Tooltip>
      ),
    },
    {
      title: "พนักงาน", key: "employee", width: 150,
      render: (_, r) => (
        <div>
          <p className="text-xs font-semibold text-brown-800">{r.user_fullname}</p>
          <p className="text-xs text-slate-400">{r.role_label}</p>
        </div>
      ),
    },
    {
      title: "ประเภท", key: "action_type", width: 110,
      render: (_, r) => {
        const cfg = ACTION_TYPE_CONFIG[r.action_type];
        return (
          <Tag className="!text-xs !py-0 !leading-5" style={{ background: `${cfg.color}15`, color: cfg.color, borderColor: "transparent" }} icon={cfg.icon}>
            {cfg.label}
          </Tag>
        );
      },
    },
    {
      title: "รายละเอียด", key: "action",
      render: (_, r) => (
        <div>
          <p className="text-xs text-slate-700">{r.action}</p>
          {r.entity && (
            <p className="text-xs text-slate-400 mt-0.5">
              {ENTITY_LABELS_TH[r.entity] ?? r.entity} · <span className="font-mono">{r.entity_id}</span>
            </p>
          )}
        </div>
      ),
    },
    {
      title: "IP Address", key: "ip", width: 120,
      render: (_, r) => (
        <span className="flex items-center gap-1 text-xs text-slate-400 font-mono">
          <GlobalOutlined className="text-xs" />
          {r.ip_address ?? "—"}
        </span>
      ),
    },
  ];

  const rowActions: DataTableAction<EmployeeLog>[] = [
    { key: "view", icon: <EyeOutlined />, tooltip: "ดูรายละเอียด", onClick: openDetail },
  ];

  return (
    <>
      {contextHolder}
      {/* ===== Employee Log Content ===== */}

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">บันทึกการทำงานของพนักงาน</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            บันทึกการเข้าใช้งานและการเปลี่ยนแปลงข้อมูลในระบบของพนักงานทุกคน
          </p>
        </div>
        <Button
          type="primary"
          size="small"
          icon={<DownloadOutlined />}
          className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8"
          onClick={handleExport}
        >
          Export
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 mb-5 lg:grid-cols-4">
        <StatCard label="รายการทั้งหมด" value={logs.length} color="#64748b" icon={<FileSearchOutlined />} />
        <StatCard label="วันนี้" value={todayCount} color="#3b82f6" icon={<ClockCircleOutlined />} />
        <StatCard label="แก้ไขข้อมูล" value={updateCount} color="#b45309" icon={<EditOutlined />} />
        <StatCard label="ลบข้อมูล" value={deleteCount} color="#dc2626" icon={<DeleteOutlined />} />
      </div>

      {/* Table */}
      <DataTable<EmployeeLog>
        data={filtered}
        columns={columns}
        loading={loading}
        searchFields={["user_fullname", "action"]}
        searchPlaceholder="ค้นหาพนักงานหรือการกระทำ..."
        rowActions={rowActions}
        onRowClick={openDetail}
        scrollX={760}
        emptyText="ไม่พบบันทึกการทำงาน"
        toolbarExtra={
          <div className="flex items-center gap-2 flex-wrap">
            <Select
              size="small"
              value={employeeFilter}
              onChange={setEmployeeFilter}
              className="!w-40"
              options={employeeOptions}
            />
            <Select
              size="small"
              value={actionTypeFilter}
              onChange={setActionTypeFilter}
              className="!w-36"
              options={ACTION_TYPE_OPTIONS}
            />
            <DatePicker.RangePicker
              size="small"
              className="!w-56"
              value={dateRange}
              onChange={(v) => setDateRange(v as [dayjs.Dayjs, dayjs.Dayjs] | null)}
              placeholder={["วันที่เริ่ม", "วันที่สิ้นสุด"]}
            />
          </div>
        }
      />

      <LogDetailDrawer log={selectedLog} open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* ===== End Employee Log Content ===== */}
    </>
  );
}
