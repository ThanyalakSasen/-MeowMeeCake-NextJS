import Product from "@/models/productModel";
import { createCrudController } from "@/lib/createCrudController";

const productController = createCrudController(Product, {
  uniqueFields: [{ field: "product_name_th", label: "ชื่อสินค้า" }],
  // product_img เป็น base64 หนัก — ตัดออกจาก list เป็นค่าเริ่มต้น หน้าที่ต้องใช้จริง (การ์ดแสดงรูป)
  // ค่อยดึงทีละชิ้นแบบ progressive ทีหลัง (ดู products/page.tsx, OrderInStore/page.tsx)
  listOnlyExcludeFields: ["product_img"],
  menuKey: "products",
});

export const { getAll, getById, create, update, remove } = productController;
export default productController;
