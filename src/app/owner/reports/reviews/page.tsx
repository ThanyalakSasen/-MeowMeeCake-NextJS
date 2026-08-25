"use client";

import { useEffect, useMemo, useState } from "react";
import { Empty, Rate, Select, Switch, Popconfirm, Button } from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";
import { DeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/th";

dayjs.extend(relativeTime);
dayjs.locale("th");

// --- Types (อ้างอิง reviewModel.ts) ---

interface RawReview {
  _id: string;
  user_id: string;
  product_id: string;
  rating: number;
  review_text: string | null;
  image: string[];
  is_visible: boolean;
  created_at: string;
}

interface RawUser { _id: string; user_fullname: string }
interface RawProduct { _id: string; product_name_th: string }

interface Review {
  id: string;
  userName: string;
  productName: string;
  rating: number;
  text: string;
  image: string[];
  isVisible: boolean;
  createdAt: string;
}

type RatingFilter = "all" | "5" | "4" | "3" | "2" | "1";

function mapReview(raw: RawReview, users: Map<string, string>, products: Map<string, string>): Review {
  return {
    id: raw._id,
    userName: users.get(raw.user_id) ?? "ลูกค้า",
    productName: products.get(raw.product_id) ?? "(ไม่ทราบสินค้า)",
    rating: raw.rating,
    text: raw.review_text ?? "",
    image: raw.image ?? [],
    isVisible: raw.is_visible,
    createdAt: raw.created_at,
  };
}

function StatCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className="text-xl font-semibold" style={{ color: color ?? "#1e293b" }}>{value}</p>
    </div>
  );
}

function RatingBar({ star, count, max }: { star: number; count: number; max: number }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-slate-500 w-8 flex-shrink-0">{star} ดาว</span>
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-amber-400 rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-400 w-6 text-right flex-shrink-0">{count}</span>
    </div>
  );
}

export default function ReviewsReportPage() {
  const { update: canUpdate, delete: canDelete } = usePermission("reports");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>("all");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [reviewRes, userRes, productRes] = await Promise.all([
          fetch("/api/reviews?limit=200"),
          fetch("/api/users?limit=200"),
          fetch("/api/products?limit=200"),
        ]);
        const [reviewJson, userJson, productJson] = await Promise.all([
          reviewRes.json(), userRes.json(), productRes.json(),
        ]);
        const userMap = new Map<string, string>(
          (userJson.data as RawUser[]).map((u) => [u._id, u.user_fullname]),
        );
        const productMap = new Map<string, string>(
          (productJson.data as RawProduct[]).map((p) => [p._id, p.product_name_th]),
        );
        if (!cancelled) {
          setReviews((reviewJson.data as RawReview[]).map((r) => mapReview(r, userMap, productMap)));
        }
      } catch {
        if (!cancelled) alert.error("โหลดรีวิวไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalCount = reviews.length;
  const avgRating = totalCount > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / totalCount : 0;
  const distribution = useMemo(() => {
    const d: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => { d[r.rating] = (d[r.rating] ?? 0) + 1; });
    return d;
  }, [reviews]);
  const maxDist = Math.max(...Object.values(distribution), 1);
  const hiddenCount = reviews.filter((r) => !r.isVisible).length;

  const filtered = ratingFilter === "all" ? reviews : reviews.filter((r) => r.rating === Number(ratingFilter));

  const toggleVisible = async (review: Review) => {
    const nextVisible = !review.isVisible;
    setReviews((prev) => prev.map((r) => (r.id === review.id ? { ...r, isVisible: nextVisible } : r)));
    try {
      const res = await fetch(`/api/reviews/${review.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_visible: nextVisible }),
      });
      if (!res.ok) throw new Error();
      alert.success(nextVisible ? "แสดงรีวิวนี้แล้ว" : "ซ่อนรีวิวนี้แล้ว");
    } catch {
      setReviews((prev) => prev.map((r) => (r.id === review.id ? { ...r, isVisible: review.isVisible } : r)));
      alert.error("อัปเดตสถานะไม่สำเร็จ");
    }
  };

  const deleteReview = async (review: Review) => {
    const prev = reviews;
    setReviews((p) => p.filter((r) => r.id !== review.id));
    try {
      const res = await fetch(`/api/reviews/${review.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      alert.success("ลบรีวิวเรียบร้อยแล้ว");
    } catch {
      setReviews(prev);
      alert.error("ลบรีวิวไม่สำเร็จ");
    }
  };

  if (loading) {
    return <LoadingSpin />;
  }

  return (
    <>

      <div className="mb-5">
        <h1 className="text-base font-semibold text-brown-800">ความคิดเห็นลูกค้า</h1>
        <p className="text-xs text-slate-400 mt-0.5">รีวิวจากลูกค้าที่ซื้อสินค้าจริง ทั้งหมด {totalCount} รายการ</p>
      </div>

      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: "minmax(0,1fr) 260px" }}>

        {/* Stat cards */}
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="คะแนนเฉลี่ย" value={totalCount > 0 ? `${avgRating.toFixed(1)} / 5` : "—"} color="#b45309" />
          <StatCard label="รีวิวทั้งหมด" value={String(totalCount)} />
          <StatCard label="ซ่อนอยู่" value={String(hiddenCount)} color={hiddenCount > 0 ? "#dc2626" : undefined} />
        </div>

        {/* Rating distribution */}
        <div className="bg-white border border-slate-100 rounded-xl px-4 py-3 flex flex-col gap-1.5 row-span-2">
          <p className="text-xs font-semibold text-slate-700 mb-1">สัดส่วนคะแนน</p>
          {[5, 4, 3, 2, 1].map((star) => (
            <RatingBar key={star} star={star} count={distribution[star] ?? 0} max={maxDist} />
          ))}
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">กรองตามคะแนน:</span>
          <Select
            size="small" value={ratingFilter} onChange={setRatingFilter} className="!w-32"
            options={[
              { value: "all", label: "ทั้งหมด" },
              { value: "5", label: "5 ดาว" },
              { value: "4", label: "4 ดาว" },
              { value: "3", label: "3 ดาว" },
              { value: "2", label: "2 ดาว" },
              { value: "1", label: "1 ดาว" },
            ]}
          />
        </div>
      </div>

      {/* Review list */}
      {filtered.length === 0 ? (
        <Empty
          description={totalCount === 0 ? "ยังไม่มีรีวิวจากลูกค้า" : "ไม่พบรีวิวตามเงื่อนไขที่เลือก"}
          className="py-16"
        />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className={`bg-white border border-slate-100 rounded-xl px-4 py-3 ${!r.isVisible ? "opacity-60" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-semibold text-brown-800">{r.userName}</p>
                    <span className="text-xs text-slate-300">·</span>
                    <p className="text-xs text-slate-500">{r.productName}</p>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <Rate disabled value={r.rating} className="!text-xs" />
                    <span className="text-xs text-slate-400">{dayjs(r.createdAt).fromNow()}</span>
                    {!r.isVisible && <span className="text-xs text-red-500 font-medium">ซ่อนอยู่</span>}
                  </div>
                  {r.text && <p className="text-xs text-slate-600 mt-2 leading-relaxed">{r.text}</p>}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Switch
                    size="small"
                    checked={r.isVisible}
                    disabled={!canUpdate}
                    onChange={() => toggleVisible(r)}
                    className={r.isVisible ? "!bg-brown-800" : ""}
                    aria-label={`แสดง/ซ่อนรีวิวของ ${r.userName}`}
                  />
                  {canDelete && (
                    <Popconfirm
                      title="ลบรีวิวนี้?"
                      description="รีวิวนี้จะถูกลบถาวร"
                      onConfirm={() => deleteReview(r)}
                      okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger: true }}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />} className="!text-xs !h-6" />
                    </Popconfirm>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
