import ComponentCategory from "@/models/componentsCategory";
import { createCrudController } from "@/lib/createCrudController";

const componentsCategoryController = createCrudController(ComponentCategory, {
  menuKey: "recipes",
});

export const { getAll, getById, create, update, remove } = componentsCategoryController;
export default componentsCategoryController;
