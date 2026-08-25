import UnitModel from "@/models/unitModel";
import { createCrudController } from "@/lib/createCrudController";

const unitController = createCrudController(UnitModel, {
  uniqueFields: [
    { field: "unit_name", label: "ชื่อหน่วย" },
    { field: "unit_abbr", label: "ตัวย่อหน่วย" },
  ],
  // หน้าจัดการหน่วยนับอยู่ใต้กลุ่ม "จัดการข้อมูลวัตถุดิบ" (แม้จะใช้ร่วมกับฝั่งสินค้าด้วยก็ตาม)
  menuKey: "ingredients",
});

export const { getAll, getById, create, update, remove } = unitController;
export default unitController;
