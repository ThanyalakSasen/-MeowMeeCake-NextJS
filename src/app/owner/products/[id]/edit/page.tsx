"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Empty } from "antd";
import { alert } from "@/lib/alert";
import { useRequirePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";
import {
  ProductFormFields,
  ProductForm, OptionItem, ApiProduct,
  fetchCategoriesAndUnits, buildProductPayload, apiProductToForm, showProductSaveError,
} from "../../formShared";

export default function EditProductPage() {
  useRequirePermission("products", "update");
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [categories, setCategories] = useState<OptionItem[]>([]);
  const [units, setUnits] = useState<OptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [{ categories, units }, productRes] = await Promise.all([
          fetchCategoriesAndUnits(),
          fetch(`/api/products/${id}`),
        ]);
        if (cancelled) return;
        setCategories(categories);
        setUnits(units);
        if (!productRes.ok) {
          setNotFound(true);
          return;
        }
        const productJson = await productRes.json();
        const product: ApiProduct = productJson.data;
        setForm(apiProductToForm(product));
        setImages(product.product_img ?? []);
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลสินค้าไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const setField = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const setPreorderField = (key: keyof ProductForm["preorder_config"], value: string) =>
    setForm((prev) => (prev ? { ...prev, preorder_config: { ...prev.preorder_config, [key]: value } } : prev));

  const handleImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => setImages((prev) => [...prev, reader.result as string]);
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => setImages((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.product_name_th || !form.product_name_eng || !form.category_id || !form.unit_id || !form.product_price) {
      alert.error("กรุณากรอกข้อมูลที่จำเป็นให้ครบ (มีเครื่องหมาย *)");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildProductPayload(form, images)),
      });
      if (!res.ok) {
        await showProductSaveError(res);
        return;
      }
      alert.success("บันทึกการแก้ไขเรียบร้อยแล้ว");
      router.push("/owner/products");
    } catch {
      await showProductSaveError(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpin />;
  }

  if (notFound || !form) {
    return <Empty description="ไม่พบสินค้านี้ อาจถูกลบไปแล้ว" className="py-16" />;
  }

  return (
    <>
      {/* ===== Edit Product Content ===== */}

      {/* Page header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">แก้ไขสินค้า</h1>
          <p className="text-xs text-slate-400 mt-0.5">{form.product_name_th}</p>
        </div>
        <span className="text-xs text-slate-400 pt-0.5 flex-shrink-0">
          <span className="text-red-500">*</span> จำเป็นต้องกรอก
        </span>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <ProductFormFields
          form={form}
          setField={setField}
          setPreorderField={setPreorderField}
          images={images}
          onImagesChange={handleImages}
          onRemoveImage={removeImage}
          fileInputRef={fileInputRef}
          categories={categories}
          units={units}
          submitting={submitting}
          onCancel={() => router.back()}
          submitLabel="บันทึกการแก้ไข"
        />
      </form>

      {/* ===== End Edit Product Content ===== */}
    </>
  );
}
