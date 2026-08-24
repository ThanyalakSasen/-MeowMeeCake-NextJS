"use client";

import { useEffect, useState } from "react";
import { SaleTransaction } from "@/types/salesTypes";

// ==============================================
// ดึง "ธุรกรรมขาย" จริงจาก endpoint รวมเดียว /api/reports/sales
// (เดิมยิง 8 เส้นแยก — orders/preorders/order-items/preorder-items/users/
// products/product-categories/recipes — แล้วมา join กันเองฝั่ง client ทำให้
// หน้ารายงานยอดขาย/สรุปกำไร-ขาดทุนโหลดช้า ย้าย join ทั้งหมดไปทำฝั่ง server แล้ว
// ดู src/app/api/reports/sales/route.ts)
// ==============================================

export function useSalesTransactions() {
  const [transactions, setTransactions] = useState<SaleTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/reports/sales");
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (!cancelled) setTransactions(json.data ?? []);
      } catch {
        // เงียบไว้ — หน้ารายงานแสดง state ว่างได้โดยไม่บล็อกการใช้งาน
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return { transactions, loading };
}
