"use client";

import { Select } from "antd";
import { Order, OrderStatus, getStatusFlow, STATUS_CONFIG, OrderType } from "../../types/orderTypes"
// --- Status pipeline dropdown ---
// ให้กรองออเดอร์ตามสถานะของ flow นั้นๆ ผ่าน dropdown เดียว พร้อมแสดงจำนวนออเดอร์ต่อสถานะ

interface OrderStatusStatsProps {
  orders: Order[];
  type: OrderType;
  selected: OrderStatus | "all";
  onSelect: (status: OrderStatus | "all") => void;
}

export default function OrderStatusStats({
  orders,
  type,
  selected,
  onSelect,
}: OrderStatusStatsProps) {
  const flow = getStatusFlow(type);
  const countFor = (status: OrderStatus | "all") =>
    status === "all" ? orders.length : orders.filter((o) => o.status === status).length;

  const items: { key: OrderStatus | "all"; label: string; color?: string }[] = [
    { key: "all", label: "ทั้งหมด" },
    ...flow.map((s) => ({ key: s, label: STATUS_CONFIG[s].label, color: STATUS_CONFIG[s].color })),
  ];

  return (
    <Select<OrderStatus | "all">
      value={selected}
      onChange={onSelect}
      size="middle"
      className="!w-60"
      popupMatchSelectWidth={false}
      options={items.map((item) => ({
        value: item.key,
        label: (
          <span className="flex items-center gap-1.5">
            {item.color && (
              <span
                className="w-1.5 h-1.5 rounded-full inline-block flex-shrink-0"
                style={{ background: item.color }}
              />
            )}
            <span>{item.label}</span>
            <span className="text-slate-400">({countFor(item.key)})</span>
          </span>
        ),
      }))}
    />
  );
}
