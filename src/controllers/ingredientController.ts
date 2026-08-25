import IngredientModel from "@/models/ingredientModel";
import { createCrudController } from "@/lib/createCrudController";

const ingredientController = createCrudController(IngredientModel, {
  menuKey: "ingredients",
});

export const { getAll, getById, create, update, remove } = ingredientController;
export default ingredientController;
