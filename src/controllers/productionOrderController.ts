import ProductionOrder from "@/models/productionOrderModel";
import { createCrudController } from "@/lib/createCrudController";

const productionOrderController = createCrudController(ProductionOrder);

export const { getAll, getById, create, update, remove } = productionOrderController;
export default productionOrderController;
