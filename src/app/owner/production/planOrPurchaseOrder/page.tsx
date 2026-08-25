"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button, Modal, Tag } from "antd";
import { PlusOutlined, EditOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";

import DataTable, { DataTableAction } from "@/app/components/table";
import { usePermission } from "@/app/components/PermissionsContext";
import ProductionOrderForm from "./components/ProductionOrderForm";
import { useProductionData } from "../useProductionData";
import {
  IProductionOrder, IRecipe, ProductionStatus,
  PRODUCTION_STATUS_CONFIG, SOURCE_TYPE_CONFIG,
  fmtDateTH,
} from "@/types/productionTypes";

// --- Row type for DataTable (needs `id: string | number`) ---
type ProductionOrderRow = IProductionOrder & { id: string };

const toRow = (o: IProductionOrder): ProductionOrderRow => ({ ...o, id: o._id });

// --- Status stat strip ---
function StatusStats({
  orders, selected, onSelect,
}: {
  orders: IProductionOrder[];
  selected: ProductionStatus | "all";
  onSelect: (status: ProductionStatus | "all") => void;
}) {
  const statuses: ProductionStatus[] = ["planned", "in_progress", "done", "cancelled"];
  const countFor = (s: ProductionStatus | "all") =>
    s === "all" ? orders.length : orders.filter((o) => o.production_status === s).length;
  const cards = [
    { key: "all" as const, label: "ทั้งหมด", color: undefined as string | undefined },
    ...statuses.map((s) => ({ key: s, label: PRODUCTION_STATUS_CONFIG[s].label, color: PRODUCTION_STATUS_CONFIG[s].dotColor })),
  ];

  return (
    <div className="grid gap-2 mb-5" style={{ gridTemplateColumns: `repeat(${cards.length}, minmax(0,1fr))` }}>
      {cards.map((c) => {
        const isSelected = selected === c.key;
        return (
          <button
            key={c.key}
            type="button"
            onClick={() => onSelect(c.key)}
            className={`text-left bg-white border rounded-xl px-3 py-2.5 transition-all ${
              isSelected ? "border-slate-700" : "border-slate-100 hover:border-slate-300"
            }`}
          >
            <p className="text-xs text-slate-400 mb-1 flex items-center gap-1.5">
              {c.color && (
                <span className="w-1.5 h-1.5 rounded-full inline-block flex-shrink-0" style={{ background: c.color }} />
              )}
              {c.label}
            </p>
            <p className="text-xl font-semibold text-brown-800">{countFor(c.key)}</p>
          </button>
        );
      })}
    </div>
  );
}

// --- Main Page ---
export default function PlanOrPurchaseOrderPage() {
  const { create: canCreate } = usePermission("production");
  const router = useRouter();
  const { orders, products, recipes, staff, rounds, loading, refetch } = useProductionData();
  const [statusFilter, setStatusFilter] = useState<ProductionStatus | "all">("all");
  const [createOpen, setCreateOpen] = useState(false);

  const productRecipeMap: Record<string, IRecipe> = {};
  for (const r of recipes) productRecipeMap[r.product_id] = r;

  const filtered = useMemo(
    () => statusFilter === "all" ? orders : orders.filter((o) => o.production_status === statusFilter),
    [orders, statusFilter],
  );

  const columns: ColumnsType<ProductionOrderRow> = [
    {
      title: "เลขที่ใบสั่งผลิต", key: "production_no", width: 150,
      render: (_, r) => <span className="text-xs font-semibold text-brown-800 font-mono">{r.production_no}</span>,
    },
    {
      title: "วันที่ผลิต", key: "production_date", width: 110,
      render: (_, r) => <span className="text-xs text-slate-600">{fmtDateTH(r.production_date)}</span>,
    },
    {
      title: "ประเภท", key: "source_type", width: 110,
      render: (_, r) => {
        const cfg = SOURCE_TYPE_CONFIG[r.source_type];
        return <Tag style={{ background: cfg.bg, color: cfg.color, borderColor: "transparent" }} className="!text-xs !py-0 !leading-5">{cfg.label}</Tag>;
      },
    },
    {
      title: "รายการสินค้า", key: "items", render: (_, r) => (
        <span className="text-xs text-slate-500">{(r.items ?? []).length} รายการ</span>
      ),
    },
    {
      title: "ผู้รับผิดชอบ", key: "assignee", width: 120,
      render: (_, r) => <span className="text-xs text-slate-500">{r.assignee?.user_fullname ?? "—"}</span>,
    },
    {
      title: "สถานะ", key: "status", width: 110,
      render: (_, r) => {
        const cfg = PRODUCTION_STATUS_CONFIG[r.production_status];
        return <Tag color={cfg.antColor} className="!text-xs !py-0 !leading-5">{cfg.label}</Tag>;
      },
    },
  ];

  const rowActions: DataTableAction<ProductionOrderRow>[] = [
    {
      key: "edit", icon: <EditOutlined />, tooltip: "ดู / แก้ไขใบสั่งผลิต",
      onClick: (r) => router.push(`/owner/production/planOrPurchaseOrder/${r._id}`),
    },
  ];

  return (
    <>
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">แผนการผลิต / ใบสั่งผลิต</h1>
          <p className="text-xs text-slate-400 mt-0.5">จัดการใบสั่งผลิตทั้งหมด {orders.length} รายการ</p>
        </div>
        {canCreate && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}
            className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8">
            สร้างใบสั่งผลิต
          </Button>
        )}
      </div>

      <StatusStats orders={orders} selected={statusFilter} onSelect={setStatusFilter} />

      <DataTable<ProductionOrderRow>
        data={filtered.map(toRow)}
        columns={columns}
        loading={loading}
        searchFields={["production_no"]}
        searchPlaceholder="ค้นหาเลขที่ใบสั่งผลิต..."
        rowActions={rowActions}
        onRowClick={(r) => router.push(`/owner/production/planOrPurchaseOrder/${r._id}`)}
        emptyText="ยังไม่มีใบสั่งผลิต"
      />

      <Modal
        title="สร้างใบสั่งผลิต"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
        width={720}
        destroyOnHidden
      >
        <ProductionOrderForm
          products={products}
          productRecipeMap={productRecipeMap}
          staff={staff}
          rounds={rounds}
          onCancel={() => setCreateOpen(false)}
          onSuccess={() => {
            refetch();
            setCreateOpen(false);
          }}
        />
      </Modal>
    </>
  );
}
