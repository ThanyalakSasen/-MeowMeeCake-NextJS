"use client";

// ==============================================
// Hook กลาง — ดึงและ populate ข้อมูลใบสั่งผลิตจริงจาก API
// ใช้ร่วมกันทั้ง 3 หน้า: planOrPurchaseOrder (list+form), productionstatus (board), productionhistory
// ==============================================

import { useCallback, useEffect, useState } from "react";
import {
  IProductionOrder, IProductionItem, IProduct, IRecipe, IUnit, IUser, IPreorderRound,
  ProductionStatus, SourceType, ProductionItemStatus,
} from "@/types/productionTypes";

interface RawUnit { _id: string; unit_name: string; unit_abbr?: string }
interface RawIngredient { _id: string; ingredient_name: string; unit_id: string; current_stock: number }
interface RawProductCategory { _id: string; product_category_name: string }
interface RawProduct {
  _id: string; product_name_th: string; product_name_eng: string; category_id: string;
  product_price: number; product_type: "ready" | "preorder"; yield_per_batch: number | null;
  unit_id: string; product_stock_quantity: number | null;
}
interface RawRecipe {
  _id: string; recipe_name: string; product_id: string; yield_qty: number; yield_unit_id: string;
  estimated_cost_per_batch: number; created_by: string;
  ingredients: { ingredient_id: string; quantity: number; unit_id: string }[];
  components: { component_id: string; quantity: number; unit_id: string }[];
}
interface RawUser {
  _id: string; user_fullname: string; user_img: string | null;
  emp_status: boolean | null; employment_type: "full_time" | "part_time" | null; role_id: string;
}
interface RawRound { _id: string; round_name: string; open_date: string; close_date: string; pickup_date: string; round_status: string }
interface RawProductionOrder {
  _id: string; production_no: string; production_date: string; source_type: SourceType;
  round_id: string | null; production_status: ProductionStatus; assigned_to: string | null;
  production_note: string | null; started_at: string | null; completed_at: string | null;
  created_at: string; updated_at: string;
}
interface RawProductionItem {
  _id: string; production_order_id: string; product_id: string; recipe_id: string;
  round_item_id: string | null; planned_qty: number; actual_qty: number | null;
  item_status: ProductionItemStatus;
  stock_impact: { ingredient_id: string; qty_consumed: number; unit_id: string }[];
  stock_updated_at: string | null; notes: string | null; created_at: string; updated_at: string;
}

function toUnit(u: RawUnit): IUnit {
  return { _id: u._id, unit_name: u.unit_name, unit_abbr: u.unit_abbr || u.unit_name, unit_type: "Custom", usage_context: ["Both"] };
}

export function useProductionData() {
  const [orders, setOrders] = useState<IProductionOrder[]>([]);
  const [products, setProducts] = useState<IProduct[]>([]);
  const [recipes, setRecipes] = useState<IRecipe[]>([]);
  const [staff, setStaff] = useState<IUser[]>([]);
  const [rounds, setRounds] = useState<IPreorderRound[]>([]);
  const [units, setUnits] = useState<IUnit[]>([]);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [unitRes, catRes, ingRes, prodRes, recipeRes, userRes, roleRes, roundRes, poRes, piRes] = await Promise.all([
        fetch("/api/units?limit=100"),
        fetch("/api/product-categories?limit=100"),
        fetch("/api/ingredients?limit=200"),
        fetch("/api/products?limit=200"),
        fetch("/api/recipes?limit=200"),
        fetch("/api/users?limit=200"),
        fetch("/api/roles?limit=50"),
        fetch("/api/preorder-rounds?limit=100"),
        fetch("/api/production-orders?limit=200"),
        fetch("/api/production-items?limit=200"),
      ]);
      if (![unitRes, catRes, ingRes, prodRes, recipeRes, userRes, roleRes, roundRes, poRes, piRes].every((r) => r.ok)) throw new Error();
      const [unitJson, catJson, ingJson, prodJson, recipeJson, userJson, roleJson, roundJson, poJson, piJson] = await Promise.all([
        unitRes.json(), catRes.json(), ingRes.json(), prodRes.json(), recipeRes.json(), userRes.json(), roleRes.json(), roundRes.json(), poRes.json(), piRes.json(),
      ]);

      const unitMap = new Map<string, IUnit>((unitJson.data as RawUnit[]).map((u) => [u._id, toUnit(u)]));
      const catMap = new Map<string, string>((catJson.data as RawProductCategory[]).map((c) => [c._id, c.product_category_name]));
      const ingMap = new Map<string, RawIngredient>((ingJson.data as RawIngredient[]).map((i) => [i._id, i]));

      const productMap = new Map<string, IProduct>();
      for (const p of prodJson.data as RawProduct[]) {
        productMap.set(p._id, {
          _id: p._id, product_name_th: p.product_name_th, product_name_eng: p.product_name_eng,
          category_id: p.category_id, product_price: p.product_price, product_type: p.product_type,
          yield_per_batch: p.yield_per_batch, unit_id: p.unit_id, product_stock_quantity: p.product_stock_quantity,
          unit: unitMap.get(p.unit_id), category: { _id: p.category_id, product_category_name: catMap.get(p.category_id) ?? "" },
        });
      }
      setProducts(Array.from(productMap.values()));

      const recipeByProduct = new Map<string, IRecipe>();
      const recipeMap = new Map<string, IRecipe>();
      for (const r of recipeJson.data as RawRecipe[]) {
        const mapped: IRecipe = {
          _id: r._id, recipe_name: r.recipe_name, product_id: r.product_id, yield_qty: r.yield_qty,
          yield_unit_id: r.yield_unit_id, estimated_cost_per_batch: r.estimated_cost_per_batch, created_by: r.created_by,
          yield_unit: unitMap.get(r.yield_unit_id),
          ingredients: r.ingredients.map((ing) => ({
            ingredient_id: ing.ingredient_id, quantity: ing.quantity, unit_id: ing.unit_id,
            ingredient: ingMap.has(ing.ingredient_id)
              ? { _id: ing.ingredient_id, ingredient_name: ingMap.get(ing.ingredient_id)!.ingredient_name, current_stock: ingMap.get(ing.ingredient_id)!.current_stock }
              : undefined,
            unit: unitMap.get(ing.unit_id),
          })),
          components: r.components.map((c) => ({ component_id: c.component_id, quantity: c.quantity, unit_id: c.unit_id })),
        };
        recipeMap.set(r._id, mapped);
        recipeByProduct.set(r.product_id, mapped);
      }
      setRecipes(Array.from(recipeMap.values()));

      const userMap = new Map<string, IUser>();
      for (const u of userJson.data as RawUser[]) {
        userMap.set(u._id, { _id: u._id, user_fullname: u.user_fullname, user_img: u.user_img, emp_status: u.emp_status, employment_type: u.employment_type });
      }
      const staffRoleIds = new Set(
        (roleJson.data as { _id: string; role_type: string }[]).filter((r) => r.role_type !== "customer").map((r) => r._id)
      );
      setStaff(
        (userJson.data as RawUser[])
          .filter((u) => staffRoleIds.has(u.role_id))
          .map((u) => userMap.get(u._id)!)
      );

      const roundMap = new Map<string, IPreorderRound>();
      for (const r of roundJson.data as RawRound[]) {
        roundMap.set(r._id, { _id: r._id, round_name: r.round_name, open_date: r.open_date, close_date: r.close_date, pickup_date: r.pickup_date, round_status: r.round_status as "open" | "closed" | "cancelled" });
      }
      setRounds(Array.from(roundMap.values()));

      const itemsByOrder = new Map<string, IProductionItem[]>();
      for (const it of piJson.data as RawProductionItem[]) {
        const product = productMap.get(it.product_id);
        const recipe = recipeMap.get(it.recipe_id);
        const mapped: IProductionItem = {
          _id: it._id, production_order_id: it.production_order_id, product_id: it.product_id, recipe_id: it.recipe_id,
          round_item_id: it.round_item_id, planned_qty: it.planned_qty, actual_qty: it.actual_qty, item_status: it.item_status,
          stock_impact: it.stock_impact.map((si) => ({
            ingredient_id: si.ingredient_id, qty_consumed: si.qty_consumed, unit_id: si.unit_id,
            ingredient: ingMap.has(si.ingredient_id) ? { ingredient_name: ingMap.get(si.ingredient_id)!.ingredient_name } : undefined,
            unit: unitMap.get(si.unit_id),
          })),
          stock_updated_at: it.stock_updated_at, notes: it.notes,
          deleted_at: null, created_at: it.created_at, updated_at: it.updated_at,
          product, recipe,
        };
        itemsByOrder.set(it.production_order_id, [...(itemsByOrder.get(it.production_order_id) ?? []), mapped]);
      }

      setOrders(
        (poJson.data as RawProductionOrder[]).map((o) => ({
          _id: o._id, production_no: o.production_no, production_date: o.production_date, source_type: o.source_type,
          round_id: o.round_id, production_status: o.production_status, assigned_to: o.assigned_to,
          production_note: o.production_note, started_at: o.started_at, completed_at: o.completed_at,
          deleted_at: null, created_at: o.created_at, updated_at: o.updated_at,
          assignee: o.assigned_to ? userMap.get(o.assigned_to) : undefined,
          round: o.round_id ? roundMap.get(o.round_id) : undefined,
          items: itemsByOrder.get(o._id) ?? [],
        }))
      );

      const owner = (userJson.data as RawUser[]).find((u) =>
        (roleJson.data as { _id: string; role_type: string }[]).find((r) => r._id === u.role_id && r.role_type === "Owner")
      );
      setOwnerId(owner?._id ?? userJson.data[0]?._id ?? null);
      setUnits(Array.from(unitMap.values()));
    } catch {
      setError("โหลดข้อมูลการผลิตไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return { orders, products, recipes, staff, rounds, units, ownerId, loading, error, refetch: loadAll };
}
