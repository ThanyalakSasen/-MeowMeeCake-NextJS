import UserLogModel from "@/models/userLogModel";
import { createCrudController } from "@/lib/createCrudController";

// หมายเหตุ: userLogModel ไม่มี field deleted_at (audit log ไม่ทำ soft delete) → ลบจริงถ้าเรียก remove()
const userLogController = createCrudController(UserLogModel, {
  softDeleteField: null,
  menuKey: "employees",
});

export const { getAll, getById, create, update, remove } = userLogController;
export default userLogController;
