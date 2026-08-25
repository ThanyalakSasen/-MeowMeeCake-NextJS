"use client";

import { useState, useEffect } from "react";
import Table, { DataTableAction } from "@/app/components/table"
import OrderStatusStats from "@/app/components/OrderStatusStats"
import {
  Button, Segmented, Drawer, Steps, Divider, Tag, Select, Alert, Image, Tooltip,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";
import { DownloadOutlined, EyeOutlined, CloseOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import {
  Order,
  OrderItem,
  OrderType,
  OrderStatus,
  PaymentStatus,
  STATUS_CONFIG,
  PAYMENT_STATUS_CONFIG,
  getStatusFlow,
  isFinalStatus,
  formatCurrency,
} from "@/types/orderTypes"
import { exportToCsv, forceText } from "@/lib/exportCsv";

// ==============================================
// จัดการคำสั่งซื้อ — หน้าเดียว ใช้แท็บสลับ พร้อมขาย / พรีออเดอร์
// ใช้ DataTable component กลาง
// วางที่: app/(owner)/orders/page.tsx
//
// ออเดอร์พร้อมขาย  → collection Orders    (/api/orders, /api/order-items)
// พรีออเดอร์        → collection Preorders (/api/preorders, /api/preorder-items)
// ทั้งสองผูกกับ /api/payments ผ่าน order_id/preorder_id
// ==============================================

// --- API mapping ---

interface RawDeliveryAddress { recipient_name: string; recipient_phone: string }
interface RawApiOrder {
  _id: string; order_no: string; user_id: string;
  order_status: OrderStatus; payment_status: PaymentStatus;
  delivery_address?: RawDeliveryAddress | null;
  total_amount: number; created_at: string; delivered_at?: string | null;
}
interface RawApiPreorder {
  _id: string; preorder_no: string; user_id: string; round_id: string;
  order_status: OrderStatus; payment_status: PaymentStatus;
  delivery_address?: RawDeliveryAddress | null;
  total_amount: number; created_at: string;
}
interface RawApiOrderItem { order_id: string; product_snapshot: { product_name_th: string }; quantity: number }
interface RawApiPreorderItem { preorder_id: string; product_snapshot: { product_name_th: string }; quantity: number }
interface RawApiPayment {
  _id: string; order_id: string | null; preorder_id: string | null;
  status: PaymentStatus; slip_image_url?: string | null; verified_at?: string | null;
}
interface RawApiRound { _id: string; pickup_date: string }
interface RawApiUser { _id: string; email?: string }

function mapReadyOrder(
  raw: RawApiOrder, items: OrderItem[], payment: RawApiPayment | undefined, userMap: Map<string, RawApiUser>
): Order {
  const user = userMap.get(raw.user_id);
  return {
    id: raw._id,
    orderNo: raw.order_no,
    createdAt: raw.created_at,
    userId: raw.user_id,
    customerName: raw.delivery_address?.recipient_name ?? user?.email ?? "(ไม่ทราบชื่อ)",
    customerPhone: raw.delivery_address?.recipient_phone ?? "—",
    items,
    type: "ready",
    totalAmount: raw.total_amount,
    status: raw.order_status,
    paymentStatus: raw.payment_status,
    paymentId: payment?._id ?? null,
    paymentSlipUrl: payment?.slip_image_url ?? null,
    paymentVerifiedAt: payment?.verified_at ?? null,
    dueDate: raw.delivered_at ?? raw.created_at,
  };
}

function mapPreorder(
  raw: RawApiPreorder, items: OrderItem[], payment: RawApiPayment | undefined,
  userMap: Map<string, RawApiUser>, roundMap: Map<string, RawApiRound>
): Order {
  const user = userMap.get(raw.user_id);
  const round = roundMap.get(raw.round_id);
  const pickupDate = round?.pickup_date ?? raw.created_at;
  return {
    id: raw._id,
    orderNo: raw.preorder_no,
    createdAt: raw.created_at,
    userId: raw.user_id,
    customerName: raw.delivery_address?.recipient_name ?? user?.email ?? "(ไม่ทราบชื่อ)",
    customerPhone: raw.delivery_address?.recipient_phone ?? "—",
    items,
    type: "preorder",
    totalAmount: raw.total_amount,
    status: raw.order_status,
    paymentStatus: raw.payment_status,
    paymentId: payment?._id ?? null,
    paymentSlipUrl: payment?.slip_image_url ?? null,
    paymentVerifiedAt: payment?.verified_at ?? null,
    dueDate: pickupDate,
    leadTimeDays: Math.max(0, dayjs(pickupDate).diff(dayjs(raw.created_at), "day")),
  };
}

function OrderDetailDrawer({ order, open, onClose, onVerifyPayment }: {
  order: Order | null; open: boolean; onClose: () => void; onVerifyPayment: (order: Order) => void;
}) {
  const { approve: canApprovePayment } = usePermission("payments");
  if (!order) return null;
  const flow = getStatusFlow(order.type);
  const currentIdx = flow.indexOf(order.status as never);
  const isCancelled = order.status === "cancelled";

  return (
    <Drawer title={`รายละเอียดออเดอร์ ${order.orderNo}`} open={open} onClose={onClose} size={400}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-blue-50 flex items-center justify-center text-sm font-semibold text-blue-700 flex-shrink-0">
            {order.customerName.slice(0, 2)}
          </div>
          <div>
            <p className="text-sm font-semibold text-brown-800">{order.customerName}</p>
            <p className="text-xs text-slate-400">{order.customerPhone}</p>
          </div>
        </div>

        <Divider className="!my-0" />

        {!isCancelled ? (
          <Steps size="small" current={currentIdx} items={flow.map((s) => ({ title: STATUS_CONFIG[s].label }))} />
        ) : (
          <Tag color="error" className="w-fit">ออเดอร์นี้ถูกยกเลิกแล้ว</Tag>
        )}

        {/* พรีออเดอร์ที่ยังไม่ชำระเงิน ต้องรอลูกค้าชำระก่อนถึงจะเข้าสู่ขั้นตอนผลิตได้ */}
        {order.type === "preorder" && order.paymentStatus === "pending" && (
          <Alert
            type="warning"
            showIcon
            title="ยังไม่ได้รับชำระเงิน"
            description="พรีออเดอร์นี้ต้องรอลูกค้าชำระเงินก่อน จึงจะเริ่มขั้นตอนผลิตได้"
            className="!text-xs"
          />
        )}

        <Divider className="!my-0" />

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">รายการสินค้า</p>
          <div className="flex flex-col gap-1.5">
            {order.items.map((it, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="text-slate-700">{it.name}</span>
                <span className="text-slate-400">x{it.qty}</span>
              </div>
            ))}
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">ประเภท</span>
            <span className="text-xs font-medium text-slate-700">{order.type === "ready" ? "หน้าร้าน" : "พรีออเดอร์"}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">การชำระเงิน</span>
            <Tag color={PAYMENT_STATUS_CONFIG[order.paymentStatus].antColor} className="!text-xs !py-0 !leading-5 !m-0">
              {PAYMENT_STATUS_CONFIG[order.paymentStatus].label}
            </Tag>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">วันที่สั่ง</span>
            <span className="text-xs font-medium text-slate-700">{dayjs(order.createdAt).format("D MMM YYYY HH:mm")}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">{order.type === "preorder" ? "กำหนดส่ง" : "วันที่จัดส่ง"}</span>
            <span className="text-xs font-medium text-slate-700">{dayjs(order.dueDate).format("D MMM YYYY")}</span>
          </div>
          {order.leadTimeDays && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Lead Time</span>
              <span className="text-xs font-medium text-slate-700">{order.leadTimeDays} วัน</span>
            </div>
          )}
        </div>

        <Divider className="!my-0" />

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">หลักฐานการชำระเงิน</p>
          {order.paymentSlipUrl ? (
            <div className="flex items-center gap-3">
              <Image
                src={order.paymentSlipUrl}
                alt={`สลิปโอนเงิน ${order.orderNo}`}
                width={56}
                height={56}
                className="rounded-lg border border-slate-200 !object-cover flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                {order.paymentVerifiedAt ? (
                  <Tag color="success" className="!text-xs !py-0.5 !leading-5">
                    ตรวจสอบแล้ว · {dayjs(order.paymentVerifiedAt).format("D MMM HH:mm")}
                  </Tag>
                ) : (
                  <>
                    <p className="text-xs text-amber-600 font-medium mb-1.5">ลูกค้าแนบสลิปแล้ว รอตรวจสอบ</p>
                    {canApprovePayment && (
                      <Button
                        size="small"
                        type="primary"
                        className="!text-xs !h-7 !bg-brown-800 !border-brown-800 hover:!bg-brown-900"
                        onClick={() => onVerifyPayment(order)}
                      >
                        ยืนยันการชำระเงิน
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">ลูกค้ายังไม่ได้แนบสลิป</p>
          )}
        </div>

        <Divider className="!my-0" />

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">ยอดรวม</span>
          <span className="text-lg font-bold text-brown-800">{formatCurrency(order.totalAmount)}</span>
        </div>
      </div>
    </Drawer>
  );
}

// --- Order list panel: ใช้ DataTable + คอลัมน์ที่ปรับตาม type ---

function OrderListPanel({
  orders, type, onUpdate, onViewDetail, onTabChange, readyCount, preorderCount,
}: {
  orders: Order[]; type: OrderType; onUpdate: (orders: Order[]) => void; onViewDetail: (o: Order) => void;
  onTabChange: (t: OrderType) => void; readyCount: number; preorderCount: number;
}) {
  const { update: canUpdate } = usePermission("orders");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | "all">("all");

  const typeOrders = orders.filter((o) => o.type === type);
  const filtered = typeOrders.filter((o) =>
    (statusFilter === "all" || o.status === statusFilter) &&
    (paymentFilter === "all" || o.paymentStatus === paymentFilter)
  );

  // ออเดอร์ที่พนักงาน/เจ้าของร้านยังไม่ได้ตรวจสอบหรือแก้ไขสถานะการชำระเงินเลย (ยังค้างเป็น "รอชำระเงิน")
  const unreviewedPaymentOrders = typeOrders.filter((o) => o.paymentStatus === "pending");

  // "ready" -> collection Orders, "preorder" -> collection Preorders
  const endpointFor = (order: Order) => (order.type === "ready" ? "orders" : "preorders");

  const handleStatusChange = async (order: Order, next: OrderStatus) => {
    if (next === order.status) return;
    const prev = orders;
    onUpdate(orders.map((o) => o.id === order.id ? { ...o, status: next } : o));
    try {
      const res = await fetch(`/api/${endpointFor(order)}/${order.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order_status: next }),
      });
      if (!res.ok) throw new Error();
      alert.success(`เปลี่ยนสถานะ ${order.orderNo} เป็น "${STATUS_CONFIG[next].label}" แล้ว`);
    } catch {
      onUpdate(prev);
      alert.error("เปลี่ยนสถานะไม่สำเร็จ");
    }
  };

  const handlePaymentStatusChange = async (order: Order, next: PaymentStatus) => {
    if (next === order.paymentStatus) return;
    const prev = orders;
    onUpdate(orders.map((o) => o.id === order.id ? { ...o, paymentStatus: next } : o));
    try {
      // อัปเดตทั้ง field payment_status บนตัวออเดอร์เอง และ payment record ที่ผูกไว้ (ถ้ามี ไม่มีก็สร้างใหม่)
      await fetch(`/api/${endpointFor(order)}/${order.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payment_status: next }),
      });
      if (order.paymentId) {
        await fetch(`/api/payments/${order.paymentId}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }),
        });
      } else {
        await fetch("/api/payments", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_id: order.type === "ready" ? order.id : null,
            preorder_id: order.type === "preorder" ? order.id : null,
            user_id: order.userId, amount: order.totalAmount, status: next,
          }),
        });
      }
      alert.success(`อัปเดตการชำระเงิน ${order.orderNo} เป็น "${PAYMENT_STATUS_CONFIG[next].label}" แล้ว`);
    } catch {
      onUpdate(prev);
      alert.error("อัปเดตการชำระเงินไม่สำเร็จ");
    }
  };

  const handleCancel = async (order: Order) => {
    const prev = orders;
    onUpdate(orders.map((o) => o.id === order.id ? { ...o, status: "cancelled" } : o));
    try {
      const res = await fetch(`/api/${endpointFor(order)}/${order.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order_status: "cancelled" }),
      });
      if (!res.ok) throw new Error();
      alert.success(`ยกเลิกออเดอร์ ${order.orderNo} แล้ว`);
    } catch {
      onUpdate(prev);
      alert.error("ยกเลิกออเดอร์ไม่สำเร็จ");
    }
  };

  // --- Export ออเดอร์ (CSV) ตามตัวกรองสถานะ/การชำระเงินที่แสดงอยู่บนหน้าจอ ---
  const handleExport = () => {
    if (filtered.length === 0) {
      alert.info("ไม่มีออเดอร์ให้ Export ในตัวกรองนี้");
      return;
    }
    const headers = [
      "เลขออเดอร์", "วันที่สั่ง", "ลูกค้า", "เบอร์โทร", "รายการสินค้า",
      "ยอดรวม", "สถานะ", "สถานะการชำระเงิน",
      ...(type === "preorder" ? ["Lead Time (วัน)"] : []),
    ];
    const rows = filtered.map((o) => [
      o.orderNo,
      forceText(dayjs(o.createdAt).format("DD/MM/YYYY HH:mm")),
      o.customerName,
      o.customerPhone,
      o.items.map((it) => `${it.name} x${it.qty}`).join(", "),
      o.totalAmount,
      STATUS_CONFIG[o.status].label,
      PAYMENT_STATUS_CONFIG[o.paymentStatus].label,
      ...(type === "preorder" ? [o.leadTimeDays ?? ""] : []),
    ]);
    exportToCsv(`คำสั่งซื้อ_${type === "ready" ? "หน้าร้าน" : "พรีออเดอร์"}_${dayjs().format("YYYYMMDD")}`, headers, rows);
    alert.success(`Export คำสั่งซื้อ ${filtered.length} รายการเรียบร้อยแล้ว`);
  };

  const columns: ColumnsType<Order> = [
    {
      title: "เลขออเดอร์",
      key: "orderNo",
      width: 110,
      render: (_: unknown, r: Order) => (
        <div>
          <p className="text-xs font-semibold text-brown-800">{r.orderNo}</p>
          <p className="text-xs text-slate-400">{dayjs(r.createdAt).format("D MMM HH:mm")}</p>
        </div>
      ),
    },
    {
      title: "ลูกค้า",
      key: "customer",
      render: (_: unknown, r: Order) => (
        <div className="flex items-center gap-2">
          <div className="w-[26px] h-[26px] rounded-full bg-blue-50 flex items-center justify-center text-xs font-semibold text-blue-700 flex-shrink-0">
            {r.customerName.slice(0, 2)}
          </div>
          <div>
            <p className="text-xs font-medium text-brown-800">{r.customerName}</p>
            <p className="text-xs text-slate-400">{r.customerPhone}</p>
          </div>
        </div>
      ),
    },
    {
      title: "รายการ",
      key: "items",
      render: (_: unknown, r: Order) => (
        <span className="text-xs text-slate-500">
          {r.items.map((it) => `${it.name} x${it.qty}`).join(", ")}
        </span>
      ),
    },
    // คอลัมน์ Lead Time แสดงเฉพาะแท็บพรีออเดอร์
    ...(type === "preorder"
      ? [{
          title: "Lead Time",
          key: "leadTime",
          width: 90,
          render: (_: unknown, r: Order) => <span className="text-xs text-slate-500">{r.leadTimeDays} วัน</span>,
        } as ColumnsType<Order>[number]]
      : []),
    {
      title: "ยอดรวม",
      dataIndex: "totalAmount",
      key: "totalAmount",
      align: "right" as const,
      width: 90,
      render: (v: number) => <span className="text-xs font-semibold text-brown-800">{formatCurrency(v)}</span>,
    },
    {
      title: "สถานะ",
      key: "status",
      width: 150,
      render: (_: unknown, r: Order) => {
        // ออเดอร์ที่จบแล้ว (สำเร็จ/ยกเลิก) ไม่ให้เปลี่ยนสถานะต่อ — โชว์เป็น Tag เฉยๆ
        if (isFinalStatus(r.status)) {
          const cfg = STATUS_CONFIG[r.status];
          return <Tag color={cfg.antColor} className="!text-xs !py-0 !leading-5 !m-0">{cfg.label}</Tag>;
        }

        const options = [...getStatusFlow(r.type), "cancelled" as OrderStatus].map((s) => ({
          value: s,
          label: STATUS_CONFIG[s].label,
        }));

        // ต้องตรวจสอบการชำระเงินให้เป็น "ชำระแล้ว" ก่อน ถึงจะแก้ไขสถานะออเดอร์ได้
        // (ตรวจผ่านสลิปในหน้ารายละเอียด หรือปรับคอลัมน์การชำระเงินด้วยตนเองก็ได้)
        const paymentVerified = r.paymentStatus === "paid";

        const select = (
          <Select<OrderStatus>
            size="small"
            value={r.status}
            className="!w-28"
            options={options}
            disabled={!paymentVerified}
            onChange={(next) => handleStatusChange(r, next)}
          />
        );

        if (paymentVerified) return select;

        return (
          <Tooltip title="ต้องตรวจสอบการชำระเงินให้เป็น &quot;ชำระแล้ว&quot; ก่อน จึงจะแก้ไขสถานะออเดอร์ได้">
            <span className="inline-block cursor-not-allowed">{select}</span>
          </Tooltip>
        );
      },
    },
    {
      title: "การชำระเงิน",
      key: "paymentStatus",
      width: 130,
      render: (_: unknown, r: Order) => (
        <Select<PaymentStatus>
          size="small"
          value={r.paymentStatus}
          className="!w-28"
          options={(Object.keys(PAYMENT_STATUS_CONFIG) as PaymentStatus[]).map((s) => ({
            value: s,
            label: PAYMENT_STATUS_CONFIG[s].label,
          }))}
          onChange={(next) => handlePaymentStatusChange(r, next)}
        />
      ),
    },
    {
      title: "สลิป",
      key: "slip",
      width: 64,
      align: "center" as const,
      render: (_: unknown, r: Order) => {
        if (!r.paymentSlipUrl) {
          return <span className="text-xs text-slate-300">—</span>;
        }
        return (
          <div className="flex flex-col items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <Image
              src={r.paymentSlipUrl}
              alt={`สลิปโอนเงิน ${r.orderNo}`}
              width={32}
              height={32}
              className="rounded border border-slate-200 !object-cover"
            />
            {!r.paymentVerifiedAt && (
              <Tooltip title="ลูกค้าแนบสลิปแล้ว รอตรวจสอบ">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" aria-label="รอตรวจสอบสลิป" />
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: type === "preorder" ? "กำหนดส่ง" : "วันที่",
      dataIndex: "dueDate",
      key: "dueDate",
      width: 90,
      render: (v: string) => <span className="text-xs text-slate-500 whitespace-nowrap">{dayjs(v).format("D MMM")}</span>,
    },
  ];

  const rowActions: DataTableAction<Order>[] = [
    { key: "view",   icon: <EyeOutlined />,  tooltip: "ดูรายละเอียด",  onClick: (r) => onViewDetail(r) },
    ...(canUpdate ? [{ key: "cancel", icon: <CloseOutlined />, tooltip: "ยกเลิกออเดอร์", danger: true,
      hidden: (r: Order) => isFinalStatus(r.status), onClick: (r: Order) => handleCancel(r) }] : []),
  ];

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-5 flex-wrap">
        <Segmented
          size="middle"
          value={type}
          onChange={(v) => onTabChange(v as OrderType)}
          options={[
            { label: `หน้าร้าน (${readyCount})`, value: "ready" },
            { label: `สินค้าพรีออเดอร์ (${preorderCount})`, value: "preorder" },
          ]}
        />
        <div className="flex items-center gap-2 flex-wrap">
          <OrderStatusStats orders={typeOrders} type={type} selected={statusFilter} onSelect={setStatusFilter} />
          <Select<PaymentStatus | "all">
            value={paymentFilter}
            onChange={setPaymentFilter}
            size="middle"
            className="!w-60"
            popupMatchSelectWidth={false}
            options={[
              {
                value: "all" as const,
                label: <span>ทุกสถานะการชำระเงิน ({typeOrders.length})</span>,
              },
              ...(Object.keys(PAYMENT_STATUS_CONFIG) as PaymentStatus[]).map((s) => ({
                value: s,
                label: (
                  <span className="flex items-center gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full inline-block flex-shrink-0"
                      style={{ background: PAYMENT_STATUS_CONFIG[s].color }}
                    />
                    <span>{PAYMENT_STATUS_CONFIG[s].label}</span>
                    <span className="text-slate-400">
                      ({typeOrders.filter((o) => o.paymentStatus === s).length})
                    </span>
                  </span>
                ),
              })),
            ]}
          />
        </div>
      </div>
      {/* แจ้งเตือนออเดอร์ที่พนักงาน/เจ้าของร้านยังไม่ได้ตรวจสอบหรือแก้ไขสถานะการชำระเงินเลย */}
      {unreviewedPaymentOrders.length > 0 && (
        <Alert
          type="warning"
          showIcon
          className="mb-3"
          title={`มี ${unreviewedPaymentOrders.length} ออเดอร์ที่ยังไม่ได้ตรวจสอบ/แก้ไขสถานะการชำระเงิน`}
          action={
            <Button size="small" className="!text-xs" onClick={() => setPaymentFilter("pending")}>
              ดูรายการ
            </Button>
          }
        />
      )}

      <Table<Order>
        data={filtered}
        columns={columns}
        searchFields={["orderNo", "customerName"]}
        searchPlaceholder="ค้นหาเลขออเดอร์, ชื่อลูกค้า..."
        rowActions={rowActions}
        selectable
        scrollX={type === "preorder" ? 960 : 880}
      />
    </div>
  );
}

// --- Main Page ---

export default function OrderManagePage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<OrderType>("ready");
  // เก็บแค่ id ที่เลือกไว้ แล้ว derive order จาก orders สดๆ ทุกครั้ง
  // กัน drawer โชว์ข้อมูลเก่าค้างหลังจากตรวจสอบสลิป/เปลี่ยนสถานะไปแล้ว
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [orderRes, preorderRes, orderItemRes, preorderItemRes, paymentRes, userRes, roundRes] = await Promise.all([
          fetch("/api/orders?limit=200"),
          fetch("/api/preorders?limit=200"),
          fetch("/api/order-items?limit=200"),
          fetch("/api/preorder-items?limit=200"),
          fetch("/api/payments?limit=200"),
          fetch("/api/users?limit=200"),
          fetch("/api/preorder-rounds?limit=100"),
        ]);
        if (![orderRes, preorderRes, orderItemRes, preorderItemRes, paymentRes, userRes, roundRes].every((r) => r.ok)) throw new Error();
        const [orderJson, preorderJson, orderItemJson, preorderItemJson, paymentJson, userJson, roundJson] = await Promise.all([
          orderRes.json(), preorderRes.json(), orderItemRes.json(), preorderItemRes.json(), paymentRes.json(), userRes.json(), roundRes.json(),
        ]);
        if (cancelled) return;

        const userMap = new Map<string, RawApiUser>(userJson.data.map((u: RawApiUser) => [u._id, u]));
        const roundMap = new Map<string, RawApiRound>(roundJson.data.map((r: RawApiRound) => [r._id, r]));
        const paymentByOrder = new Map<string, RawApiPayment>(
          paymentJson.data.filter((p: RawApiPayment) => p.order_id).map((p: RawApiPayment) => [p.order_id as string, p])
        );
        const paymentByPreorder = new Map<string, RawApiPayment>(
          paymentJson.data.filter((p: RawApiPayment) => p.preorder_id).map((p: RawApiPayment) => [p.preorder_id as string, p])
        );
        const itemsByOrder = new Map<string, OrderItem[]>();
        for (const it of orderItemJson.data as RawApiOrderItem[]) {
          itemsByOrder.set(it.order_id, [...(itemsByOrder.get(it.order_id) ?? []), { name: it.product_snapshot.product_name_th, qty: it.quantity }]);
        }
        const itemsByPreorder = new Map<string, OrderItem[]>();
        for (const it of preorderItemJson.data as RawApiPreorderItem[]) {
          itemsByPreorder.set(it.preorder_id, [...(itemsByPreorder.get(it.preorder_id) ?? []), { name: it.product_snapshot.product_name_th, qty: it.quantity }]);
        }

        const readyOrders = orderJson.data.map((o: RawApiOrder) =>
          mapReadyOrder(o, itemsByOrder.get(o._id) ?? [], paymentByOrder.get(o._id), userMap)
        );
        const preorderOrders = preorderJson.data.map((o: RawApiPreorder) =>
          mapPreorder(o, itemsByPreorder.get(o._id) ?? [], paymentByPreorder.get(o._id), userMap, roundMap)
        );
        setOrders([...readyOrders, ...preorderOrders]);
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลคำสั่งซื้อไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // สลิปโอนเงิน (slip_image_url) ถูกตัดออกจาก /api/payments แบบ list แล้ว (หนัก โหลดช้า)
  // โหลดทีละใบแบบ background หลังออเดอร์หลักขึ้นก่อน — เฉพาะออเดอร์ที่มี payment ผูกไว้จริง
  useEffect(() => {
    let cancelled = false;
    const pending = orders.filter((o) => o.paymentId && o.paymentSlipUrl === null);
    if (pending.length === 0) return;
    (async () => {
      await Promise.all(
        pending.map(async (o) => {
          try {
            const res = await fetch(`/api/payments/${o.paymentId}`);
            if (!res.ok || cancelled) return;
            const json = await res.json();
            const slip = json.data?.slip_image_url as string | null | undefined;
            if (slip && !cancelled) {
              setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, paymentSlipUrl: slip } : x)));
            }
          } catch {
            // เงียบไว้ — แค่สลิปใบนี้ยังไม่ขึ้น ไม่กระทบข้อมูลอื่น
          }
        })
      );
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders.length]);

  const readyCount    = orders.filter((o) => o.type === "ready").length;
  const preorderCount = orders.filter((o) => o.type === "preorder").length;

  const handleExport = () => {
    const tabOrders = orders.filter((o) => o.type === activeTab);
    if (tabOrders.length === 0) {
      alert.info("ไม่มีออเดอร์ให้ Export ในแท็บนี้");
      return;
    }
    const headers = [
      "เลขออเดอร์", "วันที่สั่ง", "ลูกค้า", "เบอร์โทร", "รายการสินค้า",
      "ยอดรวม", "สถานะ", "สถานะการชำระเงิน",
      ...(activeTab === "preorder" ? ["Lead Time (วัน)"] : []),
    ];
    const rows = tabOrders.map((o) => [
      o.orderNo,
      forceText(dayjs(o.createdAt).format("DD/MM/YYYY HH:mm")),
      o.customerName,
      o.customerPhone,
      o.items.map((it) => `${it.name} x${it.qty}`).join(", "),
      o.totalAmount,
      STATUS_CONFIG[o.status].label,
      PAYMENT_STATUS_CONFIG[o.paymentStatus].label,
      ...(activeTab === "preorder" ? [o.leadTimeDays ?? ""] : []),
    ]);
    exportToCsv(`คำสั่งซื้อ_${activeTab === "ready" ? "หน้าร้าน" : "พรีออเดอร์"}_${dayjs().format("YYYYMMDD")}`, headers, rows);
    alert.success(`Export คำสั่งซื้อ ${tabOrders.length} รายการเรียบร้อยแล้ว`);
  };

  const handleVerifyPayment = async (order: Order) => {
    const prev = orders;
    const verifiedAt = dayjs().format();
    setOrders((p) => p.map((o) =>
      o.id === order.id ? { ...o, paymentStatus: "paid", paymentVerifiedAt: verifiedAt } : o
    ));
    try {
      const endpoint = order.type === "ready" ? "orders" : "preorders";
      await fetch(`/api/${endpoint}/${order.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payment_status: "paid" }),
      });
      if (order.paymentId) {
        await fetch(`/api/payments/${order.paymentId}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "paid", verified_at: verifiedAt }),
        });
      }
      alert.success(`ยืนยันการชำระเงินของออเดอร์ ${order.orderNo} แล้ว`);
    } catch {
      setOrders(prev);
      alert.error("ยืนยันการชำระเงินไม่สำเร็จ");
    }
  };

  return (
    <>


      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">จัดการคำสั่งซื้อ</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            ติดตามและจัดการคำสั่งซื้อทั้งหมด {orders.length} รายการ
          </p>
        </div>
                <Button type="primary" icon={<DownloadOutlined />} size="middle" className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs" onClick={handleExport}>Export</Button>
      </div>

      {loading ? (
        <LoadingSpin />
      ) : (
        <OrderListPanel
          orders={orders}
          type={activeTab}
          onUpdate={setOrders}
          onViewDetail={(o) => { setSelectedOrderId(o.id); setDrawerOpen(true); }}
          onTabChange={setActiveTab}
          readyCount={readyCount}
          preorderCount={preorderCount}
        />
      )}

      <OrderDetailDrawer
        order={selectedOrder}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onVerifyPayment={handleVerifyPayment}
      />

   </>
  );
}