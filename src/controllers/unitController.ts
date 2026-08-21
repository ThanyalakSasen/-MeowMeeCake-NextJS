import UnitModel from "@/models/unitModel";
import { createCrudController } from "@/lib/createCrudController";

const unitController = createCrudController(UnitModel, {
  uniqueFields: [
    { field: "unit_name", label: "ชื่อหน่วย" },
    { field: "unit_abbr", label: "ตัวย่อหน่วย" },
  ],
});

export const { getAll, getById, create, update, remove } = unitController;
export default unitController;
