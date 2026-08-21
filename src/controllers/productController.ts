import Product from "@/models/productModel";
import { createCrudController } from "@/lib/createCrudController";

const productController = createCrudController(Product, {
  uniqueFields: [{ field: "product_name_th", label: "ชื่อสินค้า" }],
});

export const { getAll, getById, create, update, remove } = productController;
export default productController;
