import ProductVariantModel from "@/models/productVariantModel";
import { createCrudController } from "@/lib/createCrudController";

const productVariantController = createCrudController(ProductVariantModel);

export const { getAll, getById, create, update, remove } = productVariantController;
export default productVariantController;
