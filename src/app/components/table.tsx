"use client";

import { useState, useMemo } from "react";
import { Table, Input, Empty, Button } from "antd";
import type { ColumnsType, TableProps } from "antd/es/table";
import { SearchOutlined } from "@ant-design/icons";
import LoadingSpin from "@/app/components/LoadingSpin";

// ==============================================
// Generic DataTable Component
// ใช้ได้กับทุกหน้า: สินค้า, พนักงาน, วัตถุดิบ, คำสั่งซื้อ, แบนเนอร์ ฯลฯ
// วางที่: app/components/DataTable.tsx
// ==============================================

export interface DataTableAction<T> {
  key: string;
  label?: string;
  icon: React.ReactNode;
  onClick: (record: T) => void;
  danger?: boolean;
  hidden?: (record: T) => boolean;
  tooltip?: string;
}

interface DataTableProps<T extends { id: string | number }> {
  /** ข้อมูลที่จะแสดงในตาราง */
  data: T[];
  /** คอลัมน์ของตาราง (ใช้ของ antd Table โดยตรง — ยืดหยุ่นสูงสุด) */
  columns: ColumnsType<T>;
  /** หัวข้อด้านบนตาราง (เช่น "รายการล่าสุด") */
  title?: string;
  subtitle?: string;
  /** ฟิลด์ที่ใช้ค้นหา เช่น ["name", "sku"] — ถ้าไม่ใส่จะไม่มีช่องค้นหา */
  searchFields?: (keyof T)[];
  searchPlaceholder?: string;
  /** ปุ่ม action ท้ายแถว (แก้ไข/ลบ/ดู ฯลฯ) — เสริมต่อจาก columns ที่ส่งมา */
  rowActions?: DataTableAction<T>[];
  /** เปิด checkbox เลือกหลายแถว */
  selectable?: boolean;
  onSelectionChange?: (keys: React.Key[], rows: T[]) => void;
  /** องค์ประกอบเสริมฝั่งขวาของ toolbar เช่น filter dropdown, ปุ่มเพิ่ม */
  toolbarExtra?: React.ReactNode;
  /** จำนวนแถวต่อหน้า */
  pageSize?: number;
  /** ขนาดตาราง */
  size?: "small" | "middle";
  /** ความกว้าง scroll แนวนอน (สำหรับตารางที่คอลัมน์เยอะ) */
  scrollX?: number;
  emptyText?: string;
  loading?: boolean;
  onRowClick?: (record: T) => void;
}

export default function DataTable<T extends { id: string | number }>({
  data,
  columns,
  title,
  subtitle,
  searchFields,
  searchPlaceholder = "ค้นหา...",
  rowActions,
  selectable = false,
  onSelectionChange,
  toolbarExtra,
  pageSize = 10,
  size = "small",
  scrollX,
  emptyText = "ไม่พบข้อมูลที่ตรงกับเงื่อนไข",
  loading = false,
  onRowClick,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // --- Filtered data by search ---
  const filteredData = useMemo(() => {
    if (!search || !searchFields?.length) return data;
    const q = search.toLowerCase();
    return data.filter((row) =>
      searchFields.some((field) => {
        const value = row[field];
        return value !== undefined && value !== null && String(value).toLowerCase().includes(q);
      })
    );
  }, [data, search, searchFields]);

  // --- Build action column if rowActions provided ---
  const finalColumns: ColumnsType<T> = useMemo(() => {
    if (!rowActions?.length) return columns;
    return [
      ...columns,
      {
        title: "",
        key: "__actions",
        width: rowActions.length * 32 + 16,
        fixed: "right" as const,
        render: (_: unknown, record: T) => (
          <div className="flex items-center gap-1 justify-end">
            {rowActions
              .filter((a) => !a.hidden?.(record))
              .map((action) => (
                <Button
                  key={action.key}
                  type="text"
                  size="small"
                  icon={action.icon}
                  danger={action.danger}
                  title={action.tooltip ?? action.label}
                  aria-label={action.tooltip ?? action.label ?? action.key}
                  onClick={(e) => { e.stopPropagation(); action.onClick(record); }}
                  className={action.danger ? "!text-slate-400 hover:!text-red-500" : "!text-slate-400 hover:!text-slate-700"}
                />
              ))}
          </div>
        ),
      },
    ];
  }, [columns, rowActions]);

  const handleSelectionChange: TableProps<T>["rowSelection"] = selectable
    ? {
        selectedRowKeys,
        onChange: (keys, rows) => {
          setSelectedRowKeys(keys);
          onSelectionChange?.(keys, rows);
        },
      }
    : undefined;

  const hasToolbar = Boolean(title || searchFields?.length || toolbarExtra);

  return (
    <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">

      {/* Toolbar */}
      {hasToolbar && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 flex-wrap">
          <div>
            {title && <p className="text-sm font-semibold text-brown-800">{title}</p>}
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {searchFields?.length ? (
              <Input
                placeholder={searchPlaceholder}
                prefix={<SearchOutlined className="text-slate-300" />}
                size="small"
                className="!w-52"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                allowClear
              />
            ) : null}
            {toolbarExtra}
          </div>
        </div>
      )}

      {/* Table / Loading / Empty state — เช็ค loading ก่อน empty เสมอ ไม่งั้นตอนข้อมูลยังไม่มา
          (filteredData ว่างเพราะยังโหลดไม่เสร็จ ไม่ใช่เพราะไม่มีข้อมูลจริง) จะโชว์ Empty ผิดๆ แทนที่จะโชว์ spinner */}
      {loading && filteredData.length === 0 ? (
        <LoadingSpin className="py-12" />
      ) : filteredData.length === 0 ? (
        <Empty description={emptyText} className="py-12" />
      ) : (
        <Table<T>
          columns={finalColumns}
          dataSource={filteredData}
          rowKey="id"
          size={size}
          loading={loading}
          pagination={{ pageSize, size: "small" }}
          rowSelection={handleSelectionChange}
          scroll={scrollX ? { x: scrollX } : undefined}
          onRow={onRowClick ? (record) => ({
            onClick: () => onRowClick(record),
            className: "cursor-pointer",
          }) : undefined}
        />
      )}
    </div>
  );
}