"use client";

import { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Empty } from "antd";
import LoadingSpin from "@/app/components/LoadingSpin";

import ProductionOrderForm from "../components/ProductionOrderForm";
import { useProductionData } from "../../useProductionData";
import { IRecipe } from "@/types/productionTypes";

export default function ProductionOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { orders, products, recipes, staff, rounds, loading, refetch } = useProductionData();

  const order = useMemo(() => orders.find((o) => o._id === id), [orders, id]);

  const productRecipeMap: Record<string, IRecipe> = {};
  for (const r of recipes) productRecipeMap[r.product_id] = r;

  if (loading) {
    return <LoadingSpin />;
  }

  if (!order) {
    return <Empty description="ไม่พบใบสั่งผลิตนี้" className="py-16" />;
  }

  return (
    <ProductionOrderForm
      order={order}
      products={products}
      productRecipeMap={productRecipeMap}
      staff={staff}
      rounds={rounds}
      onCancel={() => router.push("/owner/production/planOrPurchaseOrder")}
      onSuccess={() => { refetch(); router.push("/owner/production/planOrPurchaseOrder"); }}
    />
  );
}
