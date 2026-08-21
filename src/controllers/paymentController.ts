import Payment from "@/models/paymentModel";
import { createCrudController } from "@/lib/createCrudController";

const paymentController = createCrudController(Payment);

export const { getAll, getById, create, update, remove } = paymentController;
export default paymentController;
