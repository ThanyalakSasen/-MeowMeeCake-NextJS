"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { message } from "antd";
import {
  ProductFormFields,
  ProductForm, EMPTY_PRODUCT_FORM, OptionItem,
  fetchCategoriesAndUnits, buildProductPayload, showProductSaveError,
} from "../formShared";

export default function AddProductPage() {
  const router = useRouter();
  const [form, setForm] = useState<ProductForm>(EMPTY_PRODUCT_FORM);
  const [images, setImages] = useState<string[]>([]);
  const [categories, setCategories] = useState<OptionItem[]>([]);
  const [units, setUnits] = useState<OptionItem[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingOptions(true);
      try {
        const { categories, units } = await fetchCategoriesAndUnits();
        if (!cancelled) { setCategories(categories); setUnits(units); }
      } catch {
        if (!cancelled) messageApi.error("โหลดหมวดหมู่/หน่วยนับไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setPreorderField = (key: keyof ProductForm["preorder_config"], value: string) =>
    setForm((prev) => ({ ...prev, preorder_config: { ...prev.preorder_config, [key]: value } }));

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
    if (!form.product_name_th || !form.product_name_eng || !form.category_id || !form.unit_id || !form.product_price) {
      messageApi.error("กรุณากรอกข้อมูลที่จำเป็นให้ครบ (มีเครื่องหมาย *)");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildProductPayload(form, images)),
      });
      if (!res.ok) {
        await showProductSaveError(res);
        return;
      }
      messageApi.success("บันทึกสินค้าเรียบร้อยแล้ว");
      router.push("/owner/products");
    } catch {
      await showProductSaveError(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {contextHolder}
      {/* ===== Add Product Content ===== */}

      {/* Page header */}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-base font-semibold text-slate-800">เพิ่มสินค้าใหม่</h1>
          <p className="text-xs text-slate-400 mt-0.5">กรอกข้อมูลสินค้าให้ครบถ้วนก่อนบันทึก</p>
        </div>
        <span className="text-xs text-slate-400 pt-0.5 flex-shrink-0">
          <span className="text-red-500">*</span> จำเป็นต้องกรอก
        </span>
      </div>

      {loadingOptions ? (
        <div className="py-16 text-center text-sm text-slate-400">กำลังโหลดข้อมูล...</div>
      ) : (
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
            submitLabel="บันทึกสินค้า"
          />
        </form>
      )}

      {/* ===== End Add Product Content ===== */}
    </>
  );
}
