import Component from "@/models/componentModel";
import { createCrudController } from "@/lib/createCrudController";

// ใช้เป็น "สูตรย่อย" (sub-recipe) ผูกอยู่ในหน้าจัดการสูตร — ไม่ใช่ตัวเลือกสินค้าแยกต่างหาก
const componentController = createCrudController(Component, {
  menuKey: "recipes",
});

export const { getAll, getById, create, update, remove } = componentController;
export default componentController;
