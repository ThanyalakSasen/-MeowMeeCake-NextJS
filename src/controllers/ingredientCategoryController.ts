import IngredientCategory from "@/models/ingredientCategoryModel";
import { createCrudController } from "@/lib/createCrudController";

const ingredientCategoryController = createCrudController(IngredientCategory, {
  menuKey: "ingredients",
});

export const { getAll, getById, create, update, remove } = ingredientCategoryController;
export default ingredientCategoryController;
