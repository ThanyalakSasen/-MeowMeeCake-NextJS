import SemanticTerm from "@/models/semanticTermModel";
import { createCrudController } from "@/lib/createCrudController";

const semanticTermController = createCrudController(SemanticTerm);

export const { getAll, getById, create, update, remove } = semanticTermController;
export default semanticTermController;
