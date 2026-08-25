"use client";

import { useRouter } from "next/navigation";
import { Empty, Tag } from "antd";
import LoadingSpin from "@/app/components/LoadingSpin";

import { useProductionData } from "../useProductionData";
import {
  IProductionOrder, ProductionStatus,
  PRODUCTION_STATUS_CONFIG, SOURCE_TYPE_CONFIG,
  fmtDateTH,
} from "@/types/productionTypes";

const BOARD_COLUMNS: ProductionStatus[] = ["planned", "in_progress", "done", "cancelled"];

function OrderCard({ order, onClick }: { order: IProductionOrder; onClick: () => void }) {
  const srcCfg = SOURCE_TYPE_CONFIG[order.source_type];
  const items = order.items ?? [];
  return (
    <div
      onClick={onClick}
      role="button"
      className="bg-white border border-slate-100 rounded-xl p-3 mb-2.5 last:mb-0 hover:border-slate-300 hover:shadow-sm transition-all cursor-pointer"
    >
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-xs font-semibold text-brown-800 font-mono">{order.production_no}</p>
        <Tag style={{ background: srcCfg.bg, color: srcCfg.color, borderColor: "transparent" }} className="!text-xs !py-0 !leading-5 !m-0">
          {srcCfg.label}
        </Tag>
      </div>
      <p className="text-xs text-slate-400 mb-1">{fmtDateTH(order.production_date)}</p>
      <div className="flex flex-col gap-0.5 mb-1.5">
        {items.slice(0, 2).map((it) => (
          <p key={it._id} className="text-xs text-slate-600 truncate">
            {it.product?.product_name_th ?? "—"} × {it.planned_qty}
          </p>
        ))}
        {items.length > 2 && (
          <p className="text-xs text-slate-400">+{items.length - 2} รายการ</p>
        )}
      </div>
      <p className="text-xs text-slate-400">
        {order.assignee?.user_fullname ?? "ยังไม่มอบหมาย"}
      </p>
    </div>
  );
}

export default function ProductionStatusPage() {
  const router = useRouter();
  const { orders: allOrders, loading } = useProductionData();
  const goToOrder = (id: string) => router.push(`/owner/production/planOrPurchaseOrder/${id}`);

  if (loading) {
    return <LoadingSpin />;
  }

  return (
    <>
      <div className="mb-5">
        <h1 className="text-base font-semibold text-brown-800">สถานะการผลิต</h1>
        <p className="text-xs text-slate-400 mt-0.5">ภาพรวมใบสั่งผลิตตามสถานะปัจจุบัน</p>
      </div>

      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${BOARD_COLUMNS.length}, minmax(0,1fr))` }}>
        {BOARD_COLUMNS.map((status) => {
          const cfg = PRODUCTION_STATUS_CONFIG[status];
          const orders = allOrders.filter((o) => o.production_status === status);
          return (
            <div key={status} className="bg-slate-50 border border-slate-100 rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-3">
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.dotColor }} />
                <p className="text-xs font-semibold text-slate-700">{cfg.label}</p>
                <span className="text-xs text-slate-400">({orders.length})</span>
              </div>
              {orders.length === 0 ? (
                <Empty description="ไม่มีรายการ" className="!py-6 [&_.ant-empty-description]:text-xs" />
              ) : (
                orders.map((o) => <OrderCard key={o._id} order={o} onClick={() => goToOrder(o._id)} />)
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
