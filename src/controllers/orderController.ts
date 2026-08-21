import Order from "@/models/orderModel";
import { createCrudController } from "@/lib/createCrudController";

const orderController = createCrudController(Order);

export const { getAll, getById, create, update, remove } = orderController;
export default orderController;
