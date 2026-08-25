"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2, Pencil } from "lucide-react";
import { AutoComplete, Table, Tag, Space, Flex, Input, Select, Popconfirm, Spin, Alert } from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";

import type { TableProps } from "antd";
import { useStaffRoles } from "./useStaffRoles";

interface EmployeeData {
  key: string;
  user_fullname: string;
  position: string;
  user_phone: string;
  status: string;
}

// รูปร่างข้อมูลดิบที่ได้จาก GET /api/users (field ที่อ่อนไหวถูกกรองออกโดย userController แล้ว)
interface ApiUser {
  _id: string;
  user_fullname: string;
  user_phone: string | null;
  role_id: string | null;
  emp_status: boolean | null;
}

const STATUS_WORKING = "ทำงาน";
const STATUS_LEFT = "พ้นสภาพ";

const getEmployeeStats = (employees: EmployeeData[]) => [
  {
    label: "พนักงานทั้งหมด",
    value: employees.length.toString(),
    sub: "ในระบบ",
    color: "text-green-500",
  },
  {
    label: "กำลังทำงาน",
    value: employees.filter((employee) => employee.status === STATUS_WORKING).length.toString(),
    sub: "ปัจจุบัน",
    color: "text-green-500",
  },
  {
    label: "พ้นสภาพ",
    value: employees.filter((employee) => employee.status === STATUS_LEFT).length.toString(),
    sub: "สะสม",
    color: "text-amber-500",
  },
  {
    label: "ตำแหน่งทั้งหมด",
    value: new Set(employees.map((employee) => employee.position)).size.toString(),
    sub: "ประเภท",
    color: "text-red-500",
  },
];

export default function EmployeesPage() {
  const { create: canCreate, update: canUpdate, delete: canDelete } = usePermission("employees");
  const { roles, rolesLoading, rolesError } = useStaffRoles();

  const [users, setUsers] = useState<ApiUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);

  const [options, setOptions] = useState<{ value: string }[]>([]);
  const [searchText, setSearchText] = useState("");
  const [selectedPosition, setSelectedPosition] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await fetch("/api/users?limit=200");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? "โหลดรายชื่อพนักงานไม่สำเร็จ");
      setUsers(json.data ?? []);
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const roleMap = useMemo(() => new Map(roles.map((r) => [r._id, r])), [roles]);

  // แปลง user ดิบจาก API → แถวตารางพนักงาน โดยตัดบัญชีที่ role เป็น "customer" ออก
  // (ระหว่างที่ roles ยังโหลดไม่เสร็จ ให้แสดงทุกคนไปก่อน กันหน้าว่างวูบวาบ)
  const employeeData: EmployeeData[] = useMemo(() => {
    return users
      .filter((u) => (rolesLoading ? true : !!u.role_id && roleMap.has(u.role_id)))
      .map((u) => ({
        key: u._id,
        user_fullname: u.user_fullname,
        position: (u.role_id && roleMap.get(u.role_id)?.role_name) || "ไม่ระบุ",
        user_phone: u.user_phone ?? "-",
        status: u.emp_status ? STATUS_WORKING : STATUS_LEFT,
      }));
  }, [users, roleMap, rolesLoading]);

  const handleDelete = async (id: string, name: string) => {
    try {
      const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? "ลบไม่สำเร็จ");
      alert.success(`ลบพนักงาน "${name}" เรียบร้อยแล้ว`);
      fetchUsers();
    } catch (err) {
      alert.error(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    }
  };

  const columns: TableProps<EmployeeData>["columns"] = [
    {
      title: "ชื่อ-นามสกุล",
      dataIndex: "user_fullname",
      key: "name",
      align: "center",
    },
    {
      title: "ตำแหน่ง",
      dataIndex: "position",
      key: "position",
      align: "center",
      render: (_, { position }) => (
        <Flex gap="small" wrap justify="center">
          <Tag color="blue" key={position}>
            {position}
          </Tag>
        </Flex>
      ),
    },
    {
      title: "เบอร์โทร",
      dataIndex: "user_phone",
      key: "user_phone",
      align: "center",
    },
    {
      title: "สถานะ",
      dataIndex: "status",
      key: "status",
      align: "center",
      render: (status: string) => (
        <Tag color={status === STATUS_WORKING ? "success" : "default"}>{status}</Tag>
      ),
    },
    {
      title: "จัดการ",
      key: "action",
      align: "center",
      render: (_, record) => (
        <Space size="middle">
          {canUpdate && (
            <Link
              href={`/owner/employees/editEmployee?id=${record.key}`}
              className="rounded-lg p-2 text-blue-600 transition hover:bg-blue-50 hover:text-blue-700"
              title={`แก้ไข ${record.user_fullname}`}
            >
              <Pencil size={18} />
            </Link>
          )}

          {canDelete && (
            <Popconfirm
              title="ลบพนักงานนี้?"
              description={`"${record.user_fullname}" จะถูกลบออกจากระบบ (soft delete)`}
              okText="ลบ"
              cancelText="ยกเลิก"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(record.key, record.user_fullname)}
            >
              <button
                type="button"
                className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 hover:text-red-700"
                title={`ลบ ${record.user_fullname}`}
              >
                <Trash2 size={18} />
              </button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const handleSearch = (value: string) => {
    const keyword = value.trim().toLowerCase();
    setSearchText(value);
    setOptions(
      keyword
        ? employeeData
            .filter((e) => e.user_fullname.toLowerCase().includes(keyword))
            .map((e) => ({ value: e.user_fullname }))
        : [],
    );
  };

  const filteredEmployees = employeeData.filter((employee) => {
    const keyword = searchText.trim().toLowerCase();
    const matchesSearch =
      !keyword ||
      employee.user_fullname.toLowerCase().includes(keyword) ||
      employee.position.toLowerCase().includes(keyword) ||
      employee.user_phone.includes(keyword);

    const matchesPosition =
      !selectedPosition || employee.position === selectedPosition;

    const matchesStatus = !selectedStatus || employee.status === selectedStatus;

    return matchesSearch && matchesPosition && matchesStatus;
  });

  const positionOptions = Array.from(
    new Set(employeeData.map((employee) => employee.position)),
  ).map((value) => ({ label: value, value }));

  const statusOptions = [STATUS_WORKING, STATUS_LEFT].map((value) => ({ label: value, value }));

  const stats = getEmployeeStats(filteredEmployees);
  const loading = usersLoading || rolesLoading;
  const errorMessage = usersError ?? rolesError;

  return (
    <>

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">
            จัดการข้อมูลพนักงาน
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            รายชื่อพนักงานทั้งหมด{" "}
            <span className="font-semibold">{stats[0].value}</span> คน
          </p>
        </div>

        {canCreate && (
          <Link
            href="/owner/employees/addEmployee"
            className="inline-flex items-center gap-2 rounded-lg !bg-brown-800 px-4 py-2.5 text-sm font-medium !text-white shadow-sm transition-all hover:!bg-brown-900"
          >
            <Plus size={18} />
            เพิ่มพนักงาน
          </Link>
        )}
      </div>

      {errorMessage && (
        <Alert
          type="error"
          showIcon
          title={errorMessage}
          description="ตรวจสอบว่าตั้งค่า MONGODB_URI ใน .env.local แล้ว และเชื่อมต่อฐานข้อมูลได้"
          className="mb-5"
        />
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 mb-5 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-white border border-slate-100 rounded-xl px-4 py-3"
          >
            <p className="text-xs text-slate-400 mb-1">{s.label}</p>
            <p className="text-xl font-semibold" style={{ color: "#1e293b" }}>
              {s.value}
            </p>
            <p className={`text-xs mt-1 ${s.color}`}>{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Search & Filter */}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <AutoComplete
          className="w-64"
          options={options}
          value={searchText}
          showSearch={{ onSearch: handleSearch }}
          onChange={(value) => setSearchText(String(value ?? ""))}
          onSelect={(value) => setSearchText(value)}
        >
          <Input.Search placeholder="ค้นหาพนักงาน..." allowClear />
        </AutoComplete>

        <div className="flex items-center gap-3">
          <Select
            allowClear
            placeholder="ตำแหน่ง"
            style={{ width: 160 }}
            value={selectedPosition}
            onChange={setSelectedPosition}
            options={positionOptions}
          />

          <Select
            allowClear
            placeholder="สถานะ"
            style={{ width: 160 }}
            value={selectedStatus}
            onChange={setSelectedStatus}
            options={statusOptions}
          />
        </div>
      </div>

      <div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <Spin spinning={loading}>
            <Table<EmployeeData>
              columns={columns}
              dataSource={filteredEmployees}
              rowKey="key"
              pagination={{ pageSize: 6 }}
              locale={{ emptyText: loading ? "กำลังโหลดข้อมูล..." : "ยังไม่มีข้อมูลพนักงาน" }}
            />
          </Spin>
        </div>
      </div>
    </>
  );
}
