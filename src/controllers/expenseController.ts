import Expense from "@/models/expenseModel";
import { createCrudController } from "@/lib/createCrudController";

const expenseController = createCrudController(Expense, {
  // อยู่ในหมวด "รายงานยอดขาย/การเงิน" เดียวกับ reports (ไม่มี menu_key แยกสำหรับ finance)
  menuKey: "reports",
});

export const { getAll, getById, create, update, remove } = expenseController;
export default expenseController;
