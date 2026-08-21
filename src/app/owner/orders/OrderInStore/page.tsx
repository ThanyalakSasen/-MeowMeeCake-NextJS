"use client";

import { useMemo, useState, useEffect } from "react";
import Table, { DataTableAction } from "@/app/components/table";
import {
  Segmented, Input, InputNumber, Button, Drawer, Divider, Tag, Empty, Popconfirm, message,
} from "antd";
import {
  SearchOutlined, ShoppingCartOutlined, DeleteOutlined, EyeOutlined, CloseOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { formatCurrency } from "@/types/orderTypes";

// ==============================================
// คำสั่งซื้อหน้าร้าน (POS) — ขายหน้าร้านแบบรวดเร็ว + ประวัติคำสั่งซื้อวันนี้
// ต่างจาก "จัดการคำสั่งซื้อ" (พร้อมขาย/พรีออเดอร์ทางออนไลน์) ตรงที่ลูกค้าจ่ายและรับสินค้าทันที
// ที่หน้าร้าน จึงไม่ต้องมีขั้นตอนรอจัดส่ง/ตรวจสอบสลิปเหมือนออเดอร์ออนไลน์
//
// เชื่อมกับ backend จริง: การขายหน้าร้าน = สร้าง Order จริง (order_type: "takeaway",
// สถานะ completed+paid ทันทีเพราะลูกค้าจ่ายและรับของที่หน้าเคาน์เตอร์เลย)
// หมายเหตุ: schema ของ Orders ต้องมี user_id เสมอ (ไม่รองรับลูกค้า guest ที่ไม่มีบัญชี)
// จึงผูกกับบัญชี "ลูกค้าหน้าร้าน" เริ่มต้นไว้ก่อนเมื่อไม่ได้ระบุชื่อลูกค้า
// วางที่: app/(owner)/orders/OrderInStore/page.tsx
// ==============================================

// --- Types ---

type PaymentMethod = "cash" | "qr";
type InStoreStatus = "completed" | "cancelled";

const PAYMENT_METHOD_CONFIG: Record<PaymentMethod, { label: string; antColor: string }> = {
  cash: { label: "เงินสด",        antColor: "success"    },
  qr:   { label: "พร้อมเพย์ / QR", antColor: "processing" },
};

const STATUS_CONFIG: Record<InStoreStatus, { label: string; antColor: string }> = {
  completed: { label: "สำเร็จ",  antColor: "success" },
  cancelled: { label: "ยกเลิก",  antColor: "error"   },
};

interface CatalogProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  emoji: string;
  gradient: [string, string];
  stock: number;
}

interface CartLine {
  productId: string;
  name: string;
  price: number;
  unit: string;
  qty: number;
}

interface InStoreOrderItem {
  name: string;
  qty: number;
  unit: string;
  price: number;
}

interface InStoreOrder {
  id: string;
  orderNo: string;
  createdAt: string;
  customerName: string;
  items: InStoreOrderItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: InStoreStatus;
  cashier: string;
}

// --- API mapping ---
// เฉพาะสินค้าพร้อมขายหน้าร้าน (product_type: "ready" — ไม่รวมพรีออเดอร์ที่ต้องใช้เวลาผลิต)

const GRADIENTS: [string, string][] = [
  ["#fce7f3", "#f9a8d4"], ["#dbeafe", "#93c5fd"], ["#d1fae5", "#6ee7b7"],
  ["#fef9c3", "#fcd34d"], ["#fef3c7", "#fde68a"], ["#ede9fe", "#c4b5fd"],
];
function hashStr(s: string): number { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function emojiFor(category: string): string {
  if (category.includes("ขนมปัง") || category.includes("ซาวโดว์")) return "🍞";
  if (category.includes("คัพเค้ก")) return "🧁";
  if (category.includes("เค้ก")) return "🎂";
  return "🍰";
}

interface RawApiProduct {
  _id: string; product_name_th: string; category_id: string;
  product_type: "ready" | "preorder"; product_price: number; product_stock_quantity: number | null;
}
function mapApiProduct(raw: RawApiProduct, catMap: Map<string, string>): CatalogProduct {
  const category = catMap.get(raw.category_id) ?? "อื่นๆ";
  return {
    id: raw._id,
    name: raw.product_name_th,
    category,
    price: raw.product_price,
    unit: "ชิ้น",
    emoji: emojiFor(category),
    gradient: GRADIENTS[hashStr(raw._id) % GRADIENTS.length],
    stock: raw.product_stock_quantity ?? 0,
  };
}

interface RawApiOrder {
  _id: string; order_no: string; created_at: string; order_status: InStoreStatus | string;
  subtotal: number; discount_amount: number; total_amount: number; user_id: string;
  delivery_address?: { recipient_name: string } | null;
}
interface RawApiOrderItem { order_id: string; product_snapshot: { product_name_th: string }; quantity: number; unit_price: number }
interface RawApiPayment { order_id: string | null; status: string; promptpay_ref?: string | null }
interface RawApiUser { _id: string; email?: string }

function mapApiOrder(
  raw: RawApiOrder, items: InStoreOrderItem[], payment: RawApiPayment | undefined, userMap: Map<string, RawApiUser>
): InStoreOrder {
  return {
    id: raw._id,
    orderNo: raw.order_no,
    createdAt: raw.created_at,
    customerName: raw.delivery_address?.recipient_name ?? userMap.get(raw.user_id)?.email ?? "ลูกค้าหน้าร้าน",
    items,
    subtotal: raw.subtotal,
    discount: raw.discount_amount,
    totalAmount: raw.total_amount,
    // Payment model ไม่มี field แยกเก็บวิธีชำระ — ใช้ promptpay_ref เป็นตัวบ่งชี้ว่าจ่ายผ่าน QR
    paymentMethod: payment?.promptpay_ref ? "qr" : "cash",
    status: raw.order_status === "cancelled" ? "cancelled" : "completed",
    cashier: "พนักงานขาย",
  };
}

// --- Product picker (ฝั่งซ้าย) ---

function ProductPickerCard({ product, onAdd }: { product: CatalogProduct; onAdd: (p: CatalogProduct) => void }) {
  const outOfStock = product.stock <= 0;
  return (
    <button
      type="button"
      disabled={outOfStock}
      onClick={() => onAdd(product)}
      className={`text-left bg-white border border-slate-100 rounded-xl overflow-hidden transition-all ${
        outOfStock ? "opacity-50 cursor-not-allowed" : "hover:shadow-md hover:border-slate-200 cursor-pointer"
      }`}
    >
      <div className="relative h-20 overflow-hidden">
        <div
          className="w-full h-full flex items-center justify-center text-2xl"
          style={{ background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})` }}
          aria-hidden="true"
        >
          {product.emoji}
        </div>
        <span className="absolute top-1 right-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/85 text-slate-500">
          {outOfStock ? "หมดสต็อก" : `เหลือ ${product.stock}`}
        </span>
      </div>
      <div className="px-2.5 py-2">
        <p className="text-xs font-medium text-slate-800 truncate">{product.name}</p>
        <p className="text-xs font-semibold text-slate-700 mt-0.5">
          {formatCurrency(product.price)} <span className="text-[10px] font-normal text-slate-400">/ {product.unit}</span>
        </p>
      </div>
    </button>
  );
}

// --- Cart panel (ฝั่งขวา) ---

function CartPanel({
  cart, subtotal, discount, total, customerName, paymentMethod,
  onChangeQty, onRemove, onClear, onChangeDiscount, onChangeCustomerName, onChangePaymentMethod, onConfirm,
}: {
  cart: CartLine[];
  subtotal: number;
  discount: number;
  total: number;
  customerName: string;
  paymentMethod: PaymentMethod;
  onChangeQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onChangeDiscount: (v: number) => void;
  onChangeCustomerName: (v: string) => void;
  onChangePaymentMethod: (v: PaymentMethod) => void;
  onConfirm: () => void;
}) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl flex flex-col h-fit sticky top-4">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-1.5">
          <ShoppingCartOutlined className="text-slate-400" />
          <p className="text-sm font-semibold text-slate-800">ตะกร้าสินค้า</p>
          {cart.length > 0 && <Tag className="!m-0 !text-xs">{cart.reduce((s, c) => s + c.qty, 0)} รายการ</Tag>}
        </div>
        {cart.length > 0 && (
          <Button type="text" size="small" className="!text-xs !text-slate-400" onClick={onClear}>ล้างตะกร้า</Button>
        )}
      </div>

      {cart.length === 0 ? (
        <Empty
          description={<span className="text-xs text-slate-400">แตะสินค้าด้านซ้ายเพื่อเพิ่มลงตะกร้า</span>}
          className="py-10"
        />
      ) : (
        <div className="flex flex-col gap-2.5 px-4 py-3 max-h-80 overflow-y-auto">
          {cart.map((c) => (
            <div key={c.productId} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-slate-800 truncate">{c.name}</p>
                <p className="text-xs text-slate-400">{formatCurrency(c.price)} / {c.unit}</p>
              </div>
              <InputNumber
                size="small"
                min={1}
                value={c.qty}
                onChange={(v) => onChangeQty(c.productId, v ?? 1)}
                className="!w-16"
              />
              <span className="text-xs font-semibold text-slate-700 w-14 text-right">{formatCurrency(c.price * c.qty)}</span>
              <Button
                type="text" size="small" danger icon={<DeleteOutlined />}
                aria-label={`ลบ ${c.name} ออกจากตะกร้า`}
                onClick={() => onRemove(c.productId)}
              />
            </div>
          ))}
        </div>
      )}

      <Divider className="!my-0" />

      <div className="flex flex-col gap-2 px-4 py-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">ยอดรวมสินค้า</span>
          <span className="text-xs font-medium text-slate-700">{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">ส่วนลด</span>
          <InputNumber
            size="small"
            min={0}
            max={subtotal}
            value={discount}
            onChange={(v) => onChangeDiscount(v ?? 0)}
            prefix="฿"
            className="!w-24"
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">ยอดชำระ</span>
          <span className="text-lg font-bold text-slate-800">{formatCurrency(total)}</span>
        </div>
      </div>

      <Divider className="!my-0" />

      <div className="flex flex-col gap-2.5 px-4 py-3">
        <Input
          size="small"
          placeholder="ชื่อลูกค้า (ไม่ระบุก็ได้)"
          value={customerName}
          onChange={(e) => onChangeCustomerName(e.target.value)}
        />
        <Segmented
          size="small"
          block
          value={paymentMethod}
          onChange={(v) => onChangePaymentMethod(v as PaymentMethod)}
          options={(Object.keys(PAYMENT_METHOD_CONFIG) as PaymentMethod[]).map((m) => ({
            label: PAYMENT_METHOD_CONFIG[m].label, value: m,
          }))}
        />
        <Button
          type="primary"
          disabled={cart.length === 0}
          className="!h-9 !bg-slate-800 !border-slate-800 hover:!bg-slate-900 disabled:!bg-slate-200"
          onClick={onConfirm}
        >
          ยืนยันคำสั่งซื้อ · {formatCurrency(total)}
        </Button>
      </div>
    </div>
  );
}

// --- Order detail drawer (ประวัติ) ---

function OrderDetailDrawer({ order, open, onClose, onCancel }: {
  order: InStoreOrder | null; open: boolean; onClose: () => void; onCancel: (order: InStoreOrder) => void;
}) {
  if (!order) return null;
  return (
    <Drawer title={`รายละเอียดออเดอร์ ${order.orderNo}`} open={open} onClose={onClose} size={380}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-800">{order.customerName}</p>
            <p className="text-xs text-slate-400">{dayjs(order.createdAt).format("D MMM YYYY HH:mm")}</p>
          </div>
          <Tag color={STATUS_CONFIG[order.status].antColor} className="!m-0">{STATUS_CONFIG[order.status].label}</Tag>
        </div>

        <Divider className="!my-0" />

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">รายการสินค้า</p>
          <div className="flex flex-col gap-1.5">
            {order.items.map((it, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="text-slate-700">{it.name} x{it.qty}</span>
                <span className="text-slate-500">{formatCurrency(it.price * it.qty)}</span>
              </div>
            ))}
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">ยอดรวมสินค้า</span>
            <span className="text-xs font-medium text-slate-700">{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">ส่วนลด</span>
            <span className="text-xs font-medium text-slate-700">-{formatCurrency(order.discount)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">การชำระเงิน</span>
            <Tag color={PAYMENT_METHOD_CONFIG[order.paymentMethod].antColor} className="!text-xs !py-0 !leading-5 !m-0">
              {PAYMENT_METHOD_CONFIG[order.paymentMethod].label}
            </Tag>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">พนักงานขาย</span>
            <span className="text-xs font-medium text-slate-700">{order.cashier}</span>
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">ยอดชำระ</span>
          <span className="text-lg font-bold text-slate-800">{formatCurrency(order.totalAmount)}</span>
        </div>

        {order.status !== "cancelled" && (
          <Popconfirm
            title="ยกเลิกออเดอร์นี้?"
            description="สต็อกสินค้าที่ตัดไปจะถูกคืนกลับให้อัตโนมัติ"
            okText="ยกเลิกออเดอร์" okType="danger" cancelText="ปิด"
            onConfirm={() => onCancel(order)}
          >
            <Button danger className="!h-9">ยกเลิกออเดอร์ / คืนเงิน</Button>
          </Popconfirm>
        )}
      </div>
    </Drawer>
  );
}

// --- Main page ---

export default function OrderInStorePage() {
  const [activeTab, setActiveTab] = useState<"pos" | "history">("pos");
  const [loading, setLoading] = useState(true);

  // ฝั่งขาย (POS)
  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [productSearch, setProductSearch] = useState("");

  // ประวัติคำสั่งซื้อ
  const [orders, setOrders] = useState<InStoreOrder[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? null;

  // ผู้ใช้ที่จะผูกกับออเดอร์เมื่อไม่ได้ระบุชื่อลูกค้า (schema บังคับต้องมี user_id เสมอ)
  const [walkInUserId, setWalkInUserId] = useState<string | null>(null);

  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    let cancelled = false;
    (async () => {
    setLoading(true);
    try {
      const [prodRes, catRes, orderRes, itemRes, paymentRes, userRes, roleRes] = await Promise.all([
        fetch("/api/products?limit=200"),
        fetch("/api/product-categories?limit=100"),
        fetch("/api/orders?limit=200"),
        fetch("/api/order-items?limit=200"),
        fetch("/api/payments?limit=200"),
        fetch("/api/users?limit=200"),
        fetch("/api/roles?limit=50"),
      ]);
      if (![prodRes, catRes, orderRes, itemRes, paymentRes, userRes, roleRes].every((r) => r.ok)) throw new Error();
      const [prodJson, catJson, orderJson, itemJson, paymentJson, userJson, roleJson] = await Promise.all([
        prodRes.json(), catRes.json(), orderRes.json(), itemRes.json(), paymentRes.json(), userRes.json(), roleRes.json(),
      ]);

      const catMap = new Map<string, string>(catJson.data.map((c: { _id: string; product_category_name: string }) => [c._id, c.product_category_name]));
      setCatalog(
        prodJson.data
          .filter((p: RawApiProduct) => p.product_type === "ready")
          .map((p: RawApiProduct) => mapApiProduct(p, catMap))
      );

      const userMap = new Map<string, RawApiUser>(userJson.data.map((u: RawApiUser) => [u._id, u]));
      const paymentByOrder = new Map<string, RawApiPayment>(
        paymentJson.data.filter((p: RawApiPayment) => p.order_id).map((p: RawApiPayment) => [p.order_id as string, p])
      );
      const itemsByOrder = new Map<string, InStoreOrderItem[]>();
      for (const it of itemJson.data as RawApiOrderItem[]) {
        itemsByOrder.set(it.order_id, [
          ...(itemsByOrder.get(it.order_id) ?? []),
          { name: it.product_snapshot.product_name_th, qty: it.quantity, unit: "ชิ้น", price: it.unit_price },
        ]);
      }
      // ตีความ "ขายหน้าร้าน" = ออเดอร์ประเภท takeaway ทั้งหมด (schema จริงไม่มี field แยกช่องทางขาย)
      const takeawayOrders = (orderJson.data as (RawApiOrder & { order_type: string })[]).filter((o) => o.order_type === "takeaway");
      setOrders(
        takeawayOrders
          .map((o) => mapApiOrder(o, itemsByOrder.get(o._id) ?? [], paymentByOrder.get(o._id), userMap))
          .sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf())
      );

      // ผู้ใช้ default สำหรับผูกกับออเดอร์ walk-in — ใช้บัญชีลูกค้าคนแรกที่มี ถ้าไม่มีค่อย fallback เป็นเจ้าของร้าน
      const customerUser = userJson.data.find((u: { _id: string; role_id: string }) =>
        roleJson.data.find((r: { _id: string; role_type: string }) => r._id === u.role_id && r.role_type === "customer")
      );
      setWalkInUserId(customerUser?._id ?? userJson.data[0]?._id ?? null);
    } catch {
      if (!cancelled) messageApi.error("โหลดข้อมูลไม่สำเร็จ");
    } finally {
      if (!cancelled) setLoading(false);
    }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(catalog.map((p) => p.category)))],
    [catalog]
  );

  const filteredCatalog = catalog.filter((p) =>
    (categoryFilter === "all" || p.category === categoryFilter) &&
    (!productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase()))
  );

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const total = Math.max(subtotal - discount, 0);

  const activeOrders = orders.filter((o) => o.status !== "cancelled");
  const todaySales = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
  const cancelledCount = orders.length - activeOrders.length;

  // --- Cart actions ---

  const addToCart = (product: CatalogProduct) => {
    const inCart = cart.find((c) => c.productId === product.id)?.qty ?? 0;
    if (inCart >= product.stock) {
      messageApi.warning(`สินค้า "${product.name}" มีไม่พอ (เหลือ ${product.stock} ${product.unit})`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        return prev.map((c) => c.productId === product.id ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { productId: product.id, name: product.name, price: product.price, unit: product.unit, qty: 1 }];
    });
  };

  const changeQty = (productId: string, qty: number) => {
    const product = catalog.find((p) => p.id === productId);
    const max = product?.stock ?? qty;
    const clamped = Math.min(Math.max(qty, 1), max);
    setCart((prev) => prev.map((c) => c.productId === productId ? { ...c, qty: clamped } : c));
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setDiscount(0);
    setCustomerName("");
    setPaymentMethod("cash");
  };

  const confirmOrder = async () => {
    if (cart.length === 0) return;
    if (!walkInUserId) {
      messageApi.error("ไม่พบบัญชีผู้ใช้สำหรับผูกกับออเดอร์ กรุณาลองใหม่");
      return;
    }

    const nextSeq = orders.length + 1;
    const orderNo = `POS-${String(nextSeq).padStart(4, "0")}`;
    const name = customerName.trim() || "ลูกค้าหน้าร้าน";

    try {
      const orderRes = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_no: orderNo, user_id: walkInUserId, order_type: "takeaway",
          order_status: "completed", payment_status: "paid",
          delivery_address: { recipient_name: name, recipient_phone: "-", house_no: "-", sub_district: "-", district: "-", province: "-", zip_code: "-" },
          subtotal, discount_amount: discount, delivery_fee: 0, total_amount: total,
        }),
      });
      if (!orderRes.ok) throw new Error();
      const orderJson = await orderRes.json();
      const orderId = orderJson.data._id;

      await Promise.all(cart.map((c) =>
        fetch("/api/order-items", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_id: orderId, product_id: c.productId,
            product_snapshot: { product_name_th: c.name, product_name_eng: c.name },
            quantity: c.qty, unit_price: c.price, total_price: c.price * c.qty,
          }),
        })
      ));

      await fetch("/api/payments", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId, user_id: walkInUserId, amount: total, status: "paid",
          promptpay_ref: paymentMethod === "qr" ? `POS${Date.now() % 1000000}` : null,
          verified_by: walkInUserId, verified_at: dayjs().format(),
        }),
      });

      // ตัดสต็อกสินค้าตามจำนวนที่ขายไปจริงในฐานข้อมูล
      await Promise.all(cart.map((c) => {
        const product = catalog.find((p) => p.id === c.productId);
        if (!product) return Promise.resolve();
        return fetch(`/api/products/${c.productId}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_stock_quantity: Math.max(product.stock - c.qty, 0) }),
        });
      }));

      setOrders((prev) => [{
        id: orderId, orderNo, createdAt: dayjs().format(), customerName: name,
        items: cart.map((c) => ({ name: c.name, qty: c.qty, unit: c.unit, price: c.price })),
        subtotal, discount, totalAmount: total, paymentMethod, status: "completed", cashier: "พนักงานขาย",
      }, ...prev]);
      setCatalog((prev) => prev.map((p) => {
        const line = cart.find((c) => c.productId === p.id);
        return line ? { ...p, stock: Math.max(p.stock - line.qty, 0) } : p;
      }));
      clearCart();
      messageApi.success(`บันทึกคำสั่งซื้อ ${orderNo} แล้ว ยอดชำระ ${formatCurrency(total)}`);
    } catch {
      messageApi.error("บันทึกคำสั่งซื้อไม่สำเร็จ");
    }
  };

  // --- History actions ---

  const cancelOrder = async (order: InStoreOrder) => {
    const prevOrders = orders;
    const prevCatalog = catalog;
    setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status: "cancelled" } : o));
    setCatalog((prev) => prev.map((p) => {
      const line = order.items.find((it) => it.name === p.name);
      return line ? { ...p, stock: p.stock + line.qty } : p;
    }));
    setDrawerOpen(false);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_status: "cancelled", payment_status: "refunded" }),
      });
      if (!res.ok) throw new Error();
      // คืนสต็อกสินค้าที่เคยตัดไปตอนขายกลับเข้าฐานข้อมูลจริง
      await Promise.all(order.items.map((it) => {
        const product = catalog.find((p) => p.name === it.name);
        if (!product) return Promise.resolve();
        return fetch(`/api/products/${product.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_stock_quantity: product.stock + it.qty }),
        });
      }));
      messageApi.success(`ยกเลิกออเดอร์ ${order.orderNo} แล้ว`);
    } catch {
      setOrders(prevOrders);
      setCatalog(prevCatalog);
      messageApi.error("ยกเลิกออเดอร์ไม่สำเร็จ");
    }
  };

  const columns: ColumnsType<InStoreOrder> = [
    {
      title: "เลขออเดอร์",
      key: "orderNo",
      width: 130,
      render: (_: unknown, r: InStoreOrder) => (
        <div>
          <p className="text-xs font-semibold text-slate-800">{r.orderNo}</p>
          <p className="text-xs text-slate-400">{dayjs(r.createdAt).format("D MMM HH:mm")}</p>
        </div>
      ),
    },
    { title: "ลูกค้า", dataIndex: "customerName", key: "customerName",
      render: (v: string) => <span className="text-xs text-slate-700">{v}</span> },
    {
      title: "รายการ",
      key: "items",
      render: (_: unknown, r: InStoreOrder) => (
        <span className="text-xs text-slate-500">{r.items.map((it) => `${it.name} x${it.qty}`).join(", ")}</span>
      ),
    },
    {
      title: "ยอดชำระ", dataIndex: "totalAmount", key: "totalAmount", align: "right" as const, width: 90,
      render: (v: number) => <span className="text-xs font-semibold text-slate-800">{formatCurrency(v)}</span>,
    },
    {
      title: "การชำระเงิน", key: "paymentMethod", width: 130,
      render: (_: unknown, r: InStoreOrder) => (
        <Tag color={PAYMENT_METHOD_CONFIG[r.paymentMethod].antColor} className="!text-xs !py-0 !leading-5 !m-0">
          {PAYMENT_METHOD_CONFIG[r.paymentMethod].label}
        </Tag>
      ),
    },
    {
      title: "สถานะ", key: "status", width: 90,
      render: (_: unknown, r: InStoreOrder) => (
        <Tag color={STATUS_CONFIG[r.status].antColor} className="!text-xs !py-0 !leading-5 !m-0">
          {STATUS_CONFIG[r.status].label}
        </Tag>
      ),
    },
    { title: "พนักงานขาย", dataIndex: "cashier", key: "cashier", width: 110,
      render: (v: string) => <span className="text-xs text-slate-500">{v}</span> },
  ];

  const rowActions: DataTableAction<InStoreOrder>[] = [
    { key: "view", icon: <EyeOutlined />, tooltip: "ดูรายละเอียด",
      onClick: (r) => { setSelectedOrderId(r.id); setDrawerOpen(true); } },
    { key: "cancel", icon: <CloseOutlined />, tooltip: "ยกเลิกออเดอร์", danger: true,
      hidden: (r) => r.status === "cancelled", onClick: (r) => cancelOrder(r) },
  ];

  return (
    <>
      {contextHolder}

      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-slate-800">คำสั่งซื้อหน้าร้าน</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            ขายหน้าร้านแบบรวดเร็ว ลูกค้าชำระเงินและรับสินค้าได้ทันที
          </p>
        </div>
        <Segmented
          size="middle"
          value={activeTab}
          onChange={(v) => setActiveTab(v as "pos" | "history")}
          options={[
            { label: "ขายหน้าร้าน", value: "pos" },
            { label: `ประวัติวันนี้ (${orders.length})`, value: "history" },
          ]}
        />
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-400">กำลังโหลดข้อมูล...</div>
      ) : activeTab === "pos" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
          {/* ฝั่งซ้าย: เลือกสินค้า */}
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <Input
                size="middle"
                placeholder="ค้นหาสินค้า..."
                prefix={<SearchOutlined className="text-slate-300" />}
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="!w-56"
                allowClear
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoryFilter(c)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                      categoryFilter === c
                        ? "bg-slate-800 border-slate-800 text-white"
                        : "bg-white border-slate-200 text-slate-500 hover:border-slate-300"
                    }`}
                  >
                    {c === "all" ? "ทั้งหมด" : c}
                  </button>
                ))}
              </div>
            </div>

            {filteredCatalog.length === 0 ? (
              <div className="bg-white border border-slate-100 rounded-xl">
                <Empty description="ไม่พบสินค้าที่ตรงกับเงื่อนไข" className="py-12" />
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 gap-3">
                {filteredCatalog.map((p) => (
                  <ProductPickerCard key={p.id} product={p} onAdd={addToCart} />
                ))}
              </div>
            )}
          </div>

          {/* ฝั่งขวา: ตะกร้า + ชำระเงิน */}
          <CartPanel
            cart={cart}
            subtotal={subtotal}
            discount={discount}
            total={total}
            customerName={customerName}
            paymentMethod={paymentMethod}
            onChangeQty={changeQty}
            onRemove={removeFromCart}
            onClear={clearCart}
            onChangeDiscount={setDiscount}
            onChangeCustomerName={setCustomerName}
            onChangePaymentMethod={setPaymentMethod}
            onConfirm={confirmOrder}
          />
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <div className="rounded-xl bg-white border border-slate-100 p-4">
              <p className="text-xs text-slate-400">ยอดขายวันนี้</p>
              <p className="mt-1 text-xl font-bold text-slate-800">{formatCurrency(todaySales)}</p>
            </div>
            <div className="rounded-xl bg-white border border-slate-100 p-4">
              <p className="text-xs text-slate-400">จำนวนออเดอร์ (สำเร็จ)</p>
              <p className="mt-1 text-xl font-bold text-slate-800">{activeOrders.length}</p>
            </div>
            <div className="rounded-xl bg-white border border-slate-100 p-4">
              <p className="text-xs text-slate-400">ออเดอร์ที่ยกเลิก</p>
              <p className="mt-1 text-xl font-bold text-slate-800">{cancelledCount}</p>
            </div>
          </div>

          <Table<InStoreOrder>
            data={orders}
            columns={columns}
            searchFields={["orderNo", "customerName"]}
            searchPlaceholder="ค้นหาเลขออเดอร์, ชื่อลูกค้า..."
            rowActions={rowActions}
            scrollX={780}
          />
        </div>
      )}

      <OrderDetailDrawer
        order={selectedOrder}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCancel={cancelOrder}
      />
    </>
  );
}
