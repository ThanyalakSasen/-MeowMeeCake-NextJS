"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Modal,
  Form,
  Input,
  Select,
  Tag,
  Checkbox,
  Collapse,
  Statistic,
  Popconfirm,
  Divider,
  Empty,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";
import {
  PlusOutlined,
  SaveOutlined,
  ReloadOutlined,
  DownOutlined,
  RightOutlined,
  DeleteOutlined,
} from "@ant-design/icons";

// ==============================================
// อ้างอิงสคีมาจริงจาก roleModel.ts / permissionModel.ts
// - Roles: role_name, role_type ("admin"|"staff"|"customer"), is_active
// - Permissions: role_id + menu_key (11 หมวดตายตัว) + can_view/create/update/delete/approve
// ==============================================

// --- Types ---

type MenuKey =
  | "dashboard" | "products" | "orders" | "payments" | "ingredients"
  | "stock" | "recipes" | "production" | "employees" | "promotions" | "reports";

const PERM_FIELDS = ["can_view", "can_create", "can_update", "can_delete", "can_approve"] as const;
type PermField = (typeof PERM_FIELDS)[number];

const FIELD_LABEL: Record<PermField, string> = {
  can_view: "ดู", can_create: "เพิ่ม", can_update: "แก้ไข", can_delete: "ลบ", can_approve: "อนุมัติ",
};

interface PermissionRow {
  id: string | null; // null = ยังไม่เคยสร้างใน DB (ค่าเริ่มต้นคือปิดทั้งหมด)
  can_view: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
  can_approve: boolean;
}

const EMPTY_ROW: Omit<PermissionRow, "id"> = {
  can_view: false, can_create: false, can_update: false, can_delete: false, can_approve: false,
};

interface RawRole {
  _id: string;
  role_name: string;
  role_type: "admin" | "staff" | "customer" | string;
  is_active: boolean;
}

interface RawUser {
  _id: string;
  role_id: string | null;
  is_active: boolean;
}

interface RawPermission {
  _id: string;
  role_id: string;
  menu_key: MenuKey;
  can_view: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
  can_approve: boolean;
}

// --- Icons (inline SVG) ---

const DashboardIcon = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>;
const BagIcon      = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>;
const ClipboardIcon= () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>;
const WalletIcon   = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>;
const FlaskIcon    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 3h6m-6 0v7l-4 9h14L15 10V3M9 3H7m8 0h2"/></svg>;
const BoxIcon      = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>;
const BookIcon     = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>;
const FactoryIcon  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M17 18h1a1 1 0 0 0 1-1v-4l-7 4V9l-7 4v4a1 1 0 0 0 1 1h1"/><path d="M3 21h18"/><path d="M5 21V9"/></svg>;
const UsersIcon    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
const TagIcon      = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.29-8.29a1 1 0 0 0 0-1.41z"/><circle cx="7" cy="7" r="1.5"/></svg>;
const ChartIcon    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/></svg>;

const MENU_META: Record<MenuKey, { label: string; icon: React.ReactNode }> = {
  dashboard:   { label: "Dashboard & รายงานภาพรวม", icon: <DashboardIcon /> },
  products:    { label: "จัดการสินค้า",              icon: <BagIcon /> },
  orders:      { label: "จัดการคำสั่งซื้อ",           icon: <ClipboardIcon /> },
  payments:    { label: "การชำระเงิน",                icon: <WalletIcon /> },
  ingredients: { label: "จัดการวัตถุดิบ",             icon: <FlaskIcon /> },
  stock:       { label: "จัดการสต็อก",                icon: <BoxIcon /> },
  recipes:     { label: "จัดการสูตร",                 icon: <BookIcon /> },
  production:  { label: "จัดการการผลิต",              icon: <FactoryIcon /> },
  employees:   { label: "จัดการพนักงาน",              icon: <UsersIcon /> },
  promotions:  { label: "จัดการโปรโมชัน",             icon: <TagIcon /> },
  reports:     { label: "รายงานยอดขาย/การเงิน",       icon: <ChartIcon /> },
};

const MENU_KEYS = Object.keys(MENU_META) as MenuKey[];

const ROLE_TYPE_OPTIONS = [
  { value: "admin", label: "ผู้ดูแลระบบ (admin)" },
  { value: "staff", label: "พนักงาน (staff)" },
];

function emptyRolePermissions(): Record<MenuKey, PermissionRow> {
  const out = {} as Record<MenuKey, PermissionRow>;
  for (const k of MENU_KEYS) out[k] = { id: null, ...EMPTY_ROW };
  return out;
}

function countEnabled(rows: Record<MenuKey, PermissionRow>): { on: number; total: number } {
  let on = 0;
  const total = MENU_KEYS.length * PERM_FIELDS.length;
  for (const k of MENU_KEYS) {
    for (const f of PERM_FIELDS) if (rows[k][f]) on++;
  }
  return { on, total };
}

function countRow(row: PermissionRow): { on: number; total: number } {
  let on = 0;
  for (const f of PERM_FIELDS) if (row[f]) on++;
  return { on, total: PERM_FIELDS.length };
}

// --- Main Page ---

export default function RolePermissionPage() {
  const { create: canCreate, update: canUpdate, delete: canDelete } = usePermission("employees");
  const [roles, setRoles] = useState<RawRole[]>([]);
  const [memberCounts, setMemberCounts] = useState<Record<string, number>>({});
  const [permsByRole, setPermsByRole] = useState<Record<string, Record<MenuKey, PermissionRow>>>({});
  const [actingUserId, setActingUserId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const loadAll = async () => {
    setLoading(true);
    try {
      const [roleRes, userRes, permRes] = await Promise.all([
        fetch("/api/roles?limit=100"),
        fetch("/api/users?limit=200"),
        fetch("/api/permissions?limit=500"),
      ]);
      const [roleJson, userJson, permJson] = await Promise.all([roleRes.json(), userRes.json(), permRes.json()]);

      const rawRoles: RawRole[] = roleJson.data ?? [];
      const rawUsers: RawUser[] = userJson.data ?? [];
      const rawPerms: RawPermission[] = permJson.data ?? [];

      const counts: Record<string, number> = {};
      rawUsers.forEach((u) => {
        if (!u.role_id) return;
        counts[u.role_id] = (counts[u.role_id] ?? 0) + 1;
      });

      const byRole: Record<string, Record<MenuKey, PermissionRow>> = {};
      rawRoles.forEach((r) => { byRole[r._id] = emptyRolePermissions(); });
      rawPerms.forEach((p) => {
        if (!byRole[p.role_id]) return;
        byRole[p.role_id][p.menu_key] = {
          id: p._id,
          can_view: p.can_view, can_create: p.can_create, can_update: p.can_update,
          can_delete: p.can_delete, can_approve: p.can_approve,
        };
      });

      // ผู้ใช้ role "admin"-ish คนแรกที่ active → ใช้เป็น granted_by (ผู้อนุมัติสิทธิ์ในระบบยังไม่มี auth session จริง)
      const adminRole = rawRoles.find((r) => r.role_type === "admin" || r.role_name === "Owner");
      const acting = rawUsers.find((u) => u.is_active && adminRole && u.role_id === adminRole._id) ?? rawUsers[0];

      setRoles(rawRoles);
      setMemberCounts(counts);
      setPermsByRole(byRole);
      setActingUserId(acting?._id ?? null);
      setSelectedId((prev) => prev ?? rawRoles[0]?._id ?? null);
    } catch {
      alert.error("โหลดข้อมูลสิทธิ์ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadAll();
      if (cancelled) return;
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedRole = roles.find((r) => r._id === selectedId) ?? null;
  const selectedRows = selectedId ? permsByRole[selectedId] : undefined;
  const { on, total } = selectedRows ? countEnabled(selectedRows) : { on: 0, total: 0 };

  const setField = (menuKey: MenuKey, field: PermField, value: boolean) => {
    if (!selectedId) return;
    setPermsByRole((prev) => ({
      ...prev,
      [selectedId]: { ...prev[selectedId], [menuKey]: { ...prev[selectedId][menuKey], [field]: value } },
    }));
  };

  const toggleAllSection = (menuKey: MenuKey) => {
    if (!selectedId || !selectedRows) return;
    const row = selectedRows[menuKey];
    const { on: rOn, total: rTotal } = countRow(row);
    const setTo = rOn < rTotal;
    setPermsByRole((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        [menuKey]: { ...row, can_view: setTo, can_create: setTo, can_update: setTo, can_delete: setTo, can_approve: setTo },
      },
    }));
  };

  // --- Persist ---

  async function persistRow(roleId: string, menuKey: MenuKey, row: PermissionRow): Promise<PermissionRow> {
    const payload = {
      can_view: row.can_view, can_create: row.can_create, can_update: row.can_update,
      can_delete: row.can_delete, can_approve: row.can_approve,
    };
    if (row.id) {
      const res = await fetch(`/api/permissions/${row.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      return row;
    }
    // ยังไม่มีในฐานข้อมูล — สร้างเฉพาะตอนมีสิทธิ์อย่างน้อย 1 อย่างเปิดอยู่ (กันแถวว่างไร้ประโยชน์)
    if (!payload.can_view && !payload.can_create && !payload.can_update && !payload.can_delete && !payload.can_approve) {
      return row;
    }
    if (!actingUserId) throw new Error("ไม่พบผู้ใช้สำหรับบันทึกสิทธิ์ (granted_by)");
    const res = await fetch("/api/permissions", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role_id: roleId, menu_key: menuKey, granted_by: actingUserId, ...payload }),
    });
    if (!res.ok) throw new Error();
    const json = await res.json();
    return { ...row, id: json.data._id };
  }

  const handleSave = async () => {
    if (!selectedId || !selectedRows || !selectedRole) return;
    setSaving(true);
    try {
      const updated: Record<MenuKey, PermissionRow> = { ...selectedRows };
      for (const k of MENU_KEYS) {
        updated[k] = await persistRow(selectedId, k, selectedRows[k]);
      }
      setPermsByRole((prev) => ({ ...prev, [selectedId]: updated }));
      alert.success(`บันทึกสิทธิ์ ${selectedRole.role_name} เรียบร้อยแล้ว`);
    } catch {
      alert.error("บันทึกสิทธิ์ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSaving(false);
    }
  };

  const resetRole = async () => {
    if (!selectedId || !selectedRows) return;
    setSaving(true);
    try {
      const updated: Record<MenuKey, PermissionRow> = { ...selectedRows };
      for (const k of MENU_KEYS) {
        const row = selectedRows[k];
        if (!row.id) { updated[k] = { id: null, ...EMPTY_ROW }; continue; }
        updated[k] = await persistRow(selectedId, k, { ...row, ...EMPTY_ROW });
      }
      setPermsByRole((prev) => ({ ...prev, [selectedId]: updated }));
      alert.info("รีเซ็ตสิทธิ์เรียบร้อยแล้ว");
    } catch {
      alert.error("รีเซ็ตสิทธิ์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  // --- Roles CRUD ---

  const handleAddRole = async () => {
    const values = await form.validateFields();
    try {
      const res = await fetch("/api/roles", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role_name: values.name, role_type: values.role_type, is_active: true }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      const newRole: RawRole = json.data;

      const newRolePerms = emptyRolePermissions();
      const copyFromId: string | undefined = values.copyFrom;
      if (copyFromId && permsByRole[copyFromId]) {
        for (const k of MENU_KEYS) {
          const src = permsByRole[copyFromId][k];
          newRolePerms[k] = await persistRow(newRole._id, k, { ...src, id: null });
        }
      }

      setRoles((prev) => [...prev, newRole]);
      setPermsByRole((prev) => ({ ...prev, [newRole._id]: newRolePerms }));
      setSelectedId(newRole._id);
      setModalOpen(false);
      form.resetFields();
      alert.success(`สร้าง Role "${newRole.role_name}" เรียบร้อยแล้ว`);
    } catch {
      alert.error("สร้าง Role ไม่สำเร็จ");
    }
  };

  const handleDeleteRole = async (role: RawRole) => {
    try {
      const res = await fetch(`/api/roles/${role._id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      const remaining = roles.filter((r) => r._id !== role._id);
      setRoles(remaining);
      if (selectedId === role._id) setSelectedId(remaining[0]?._id ?? null);
      alert.success(`ลบ Role "${role.role_name}" เรียบร้อยแล้ว`);
    } catch {
      alert.error("ลบ Role ไม่สำเร็จ");
    }
  };

  // emoji/badge ไม่มีใน schema จริง — คำนวณแบบ deterministic จาก role_type เพื่อความสวยงามเท่านั้น
  const roleVisual = (role: RawRole): { emoji: string; badgeColor: string; iconBg: string } => {
    if (role.role_type === "admin" || role.role_name === "Owner") return { emoji: "👑", badgeColor: "#db2777", iconBg: "bg-pink-50" };
    if (role.role_type === "customer") return { emoji: "🧑‍🤝‍🧑", badgeColor: "#15803d", iconBg: "bg-green-50" };
    return { emoji: "👤", badgeColor: "#1d4ed8", iconBg: "bg-blue-50" };
  };

  const sectionHeader = (menuKey: MenuKey) => {
    if (!selectedRows) return null;
    const row = selectedRows[menuKey];
    const { on: rOn, total: rTotal } = countRow(row);
    return (
      <div className="flex items-center justify-between w-full pr-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <span className="text-slate-400">{MENU_META[menuKey].icon}</span>
          {MENU_META[menuKey].label}
        </div>
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <span className="text-xs text-slate-400">{rOn}/{rTotal}</span>
          <Button
            size="small" type="text" className="!text-xs !text-slate-400 !h-auto !py-0.5 !px-1.5"
            onClick={() => toggleAllSection(menuKey)}
          >
            {rOn < rTotal ? "เปิดทั้งหมด" : "ปิดทั้งหมด"}
          </Button>
        </div>
      </div>
    );
  };

  if (loading) {
    return <LoadingSpin />;
  }

  return (
    <>

      {/* Page header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">จัดการสิทธิ์การเข้าถึง</h1>
          <p className="text-xs text-slate-400 mt-0.5">กำหนดสิทธิ์การใช้งานระบบให้แต่ละ Role ของพนักงาน</p>
        </div>
        {canCreate && (
          <Button
            type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}
            className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8"
          >
            เพิ่ม Role ใหม่
          </Button>
        )}
      </div>

      {roles.length === 0 ? (
        <Empty description="ยังไม่มี Role ในระบบ" className="py-16" />
      ) : (
      <div className="grid gap-4" style={{ gridTemplateColumns: "232px 1fr" }}>

        {/* ── Role list ── */}
        <div className="bg-white border border-slate-100 rounded-xl overflow-hidden self-start">
          <div className="px-3.5 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-700">
            Roles ทั้งหมด
          </div>

          {roles.map((role) => {
            const isSelected = role._id === selectedId;
            const { emoji, iconBg } = roleVisual(role);
            return (
              <button
                key={role._id}
                type="button"
                onClick={() => setSelectedId(role._id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 border-b border-slate-50 last:border-0 text-left transition-colors ${isSelected ? "bg-slate-50" : "hover:bg-slate-50"}`}
              >
                <div className={`w-8 h-8 ${iconBg} rounded-lg flex items-center justify-center text-sm flex-shrink-0`} aria-hidden="true">
                  {emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-brown-800 truncate">{role.role_name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{memberCounts[role._id] ?? 0} คน</p>
                </div>
                {isSelected
                  ? <DownOutlined className="text-slate-400 text-xs flex-shrink-0" />
                  : <RightOutlined className="text-slate-300 text-xs flex-shrink-0" />}
              </button>
            );
          })}

          {canCreate && (
            <button
              type="button" onClick={() => setModalOpen(true)}
              className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-colors"
            >
              <PlusOutlined className="text-xs" /> เพิ่ม Role ใหม่
            </button>
          )}
        </div>

        {/* ── Permission panel ── */}
        {selectedRole && selectedRows ? (
        <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">

          {/* Panel header */}
          <div className="flex items-start justify-between px-4 py-3.5 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-brown-800">{selectedRole.role_name}</h2>
                <Tag color={roleVisual(selectedRole).badgeColor} className="!text-xs !py-0 !leading-5">
                  {selectedRole.role_type}
                </Tag>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{memberCounts[selectedRole._id] ?? 0} คนใน Role นี้</p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              {canDelete && (
                <Popconfirm
                  title="ลบ Role นี้?"
                  description="Role และการอ้างอิงพนักงานควรตรวจสอบก่อนลบ"
                  onConfirm={() => handleDeleteRole(selectedRole)}
                  okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger: true }}
                >
                  <Button size="small" danger icon={<DeleteOutlined />} className="!text-xs">ลบ Role</Button>
                </Popconfirm>
              )}
              {canUpdate && (
                <Popconfirm
                  title="รีเซ็ตสิทธิ์ทั้งหมด?"
                  description="สิทธิ์ทั้งหมดของ Role นี้จะถูกปิดและบันทึกทันที"
                  onConfirm={resetRole}
                  okText="รีเซ็ต" cancelText="ยกเลิก" okButtonProps={{ danger: true }}
                >
                  <Button size="small" icon={<ReloadOutlined />} className="!text-xs" loading={saving}>รีเซ็ต</Button>
                </Popconfirm>
              )}
              {canUpdate && (
                <Button
                  size="small" type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={saving}
                  className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs"
                >
                  บันทึกสิทธิ์
                </Button>
              )}
            </div>
          </div>

          {/* Summary strip */}
          <div className="grid grid-cols-3 gap-0 border-b border-slate-100 bg-slate-50">
            {[
              { title: total,      label: "ทั้งหมด",     valueStyle: { color: "#1e293b", fontSize: 18 } },
              { title: on,         label: "เปิดใช้งาน",  valueStyle: { color: "#16a34a", fontSize: 18 } },
              { title: total - on, label: "ปิดใช้งาน",   valueStyle: { color: "#94a3b8", fontSize: 18 } },
            ].map((s, i) => (
              <div key={i} className="text-center py-3 border-r border-slate-100 last:border-0">
                <Statistic
                  title={<span className="text-xs text-slate-400">{s.label}</span>}
                  value={s.title}
                  suffix={<span className="text-xs text-slate-400">สิทธิ์</span>}
                  styles={{ content: s.valueStyle }}
                  className="!leading-none"
                />
              </div>
            ))}
          </div>

          {/* Collapse sections */}
          <Collapse
            defaultActiveKey={MENU_KEYS}
            ghost
            expandIconPlacement="end"
            className="!rounded-none"
            items={MENU_KEYS.map((menuKey) => ({
              key: menuKey,
              label: sectionHeader(menuKey),
              className: "!border-b !border-slate-100 last:!border-0",
              children: (
                <div className="px-4 py-2.5 flex items-center gap-4 flex-wrap">
                  {PERM_FIELDS.map((field) => (
                    <Checkbox
                      key={field}
                      checked={selectedRows[menuKey][field]}
                      onChange={(e) => setField(menuKey, field, e.target.checked)}
                      className="!text-xs !text-slate-500"
                    >
                      {FIELD_LABEL[field]}
                    </Checkbox>
                  ))}
                </div>
              ),
            }))}
          />
        </div>
        ) : (
          <div className="bg-white border border-slate-100 rounded-xl p-10">
            <Empty description="เลือก Role ทางซ้ายเพื่อจัดการสิทธิ์" />
          </div>
        )}
      </div>
      )}

      {/* ── Add Role Modal ── */}
      <Modal
        title="เพิ่ม Role ใหม่"
        open={modalOpen}
        onCancel={() => { setModalOpen(false); form.resetFields(); }}
        onOk={handleAddRole}
        okText="สร้าง Role"
        cancelText="ยกเลิก"
        okButtonProps={{ className: "!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
        width={400}
        destroyOnHidden
      >
        <Divider className="!my-3" />
        <Form form={form} layout="vertical" size="small">
          <Form.Item
            name="name" label="ชื่อ Role"
            rules={[{ required: true, message: "กรุณากรอกชื่อ Role" }]}
          >
            <Input placeholder="เช่น ผู้จัดการสาขา" />
          </Form.Item>

          <Form.Item
            name="role_type" label="ประเภท Role" initialValue="staff"
            rules={[{ required: true, message: "กรุณาเลือกประเภท Role" }]}
          >
            <Select options={ROLE_TYPE_OPTIONS} />
          </Form.Item>

          <Form.Item name="copyFrom" label="คัดลอกสิทธิ์จาก Role">
            <Select
              placeholder="เริ่มต้นจากศูนย์ (ไม่มีสิทธิ์)"
              allowClear
              options={roles.map((r) => ({ value: r._id, label: `${roleVisual(r).emoji} ${r.role_name}` }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
