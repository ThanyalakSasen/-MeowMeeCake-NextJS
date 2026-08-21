import Cart from "@/models/cartModel";
import { createCrudController } from "@/lib/createCrudController";

const cartController = createCrudController(Cart);

export const { getAll, getById, create, update, remove } = cartController;
export default cartController;
