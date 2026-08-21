import ProductOptionModel from "@/models/productOptionModel";
import { createCrudController } from "@/lib/createCrudController";

const productOptionController = createCrudController(ProductOptionModel);

export const { getAll, getById, create, update, remove } = productOptionController;
export default productOptionController;
