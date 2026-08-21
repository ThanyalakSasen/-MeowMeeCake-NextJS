import ProductCategoryModel from "@/models/productCategoryModel";
import { createCrudController } from "@/lib/createCrudController";

const productCategoryController = createCrudController(ProductCategoryModel);

export const { getAll, getById, create, update, remove } = productCategoryController;
export default productCategoryController;
