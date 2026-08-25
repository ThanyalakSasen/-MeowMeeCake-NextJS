import Bundle from "@/models/bundleModel";
import { createCrudController } from "@/lib/createCrudController";

const bundleController = createCrudController(Bundle, {
  menuKey: "promotions",
});

export const { getAll, getById, create, update, remove } = bundleController;
export default bundleController;
