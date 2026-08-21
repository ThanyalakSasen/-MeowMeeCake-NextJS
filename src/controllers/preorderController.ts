import Preorder from "@/models/preorderModel";
import { createCrudController } from "@/lib/createCrudController";

const preorderController = createCrudController(Preorder);

export const { getAll, getById, create, update, remove } = preorderController;
export default preorderController;
