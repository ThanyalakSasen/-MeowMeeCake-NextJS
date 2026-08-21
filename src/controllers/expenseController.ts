import Expense from "@/models/expenseModel";
import { createCrudController } from "@/lib/createCrudController";

const expenseController = createCrudController(Expense);

export const { getAll, getById, create, update, remove } = expenseController;
export default expenseController;
