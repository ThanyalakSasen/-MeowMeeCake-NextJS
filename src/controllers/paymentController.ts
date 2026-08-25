import Payment from "@/models/paymentModel";
import { createCrudController } from "@/lib/createCrudController";

const paymentController = createCrudController(Payment, {
  // slip_image_url เป็น base64 หนัก — ตัดออกจาก list เป็นค่าเริ่มต้น (ทำให้หน้าคำสั่งซื้อหน้าร้าน/
  // จัดการคำสั่งซื้อโหลดช้ามาก) หน้าที่ต้องโชว์สลิปจริง (manageOrders) ค่อยดึงทีละใบแบบ progressive ทีหลัง
  listOnlyExcludeFields: ["slip_image_url"],
  menuKey: "payments",
});

export const { getAll, getById, create, update, remove } = paymentController;
export default paymentController;
