import AddressModel from "@/models/addressModel";
import { createCrudController } from "@/lib/createCrudController";

const addressController = createCrudController(AddressModel);

export const { getAll, getById, create, update, remove } = addressController;
export default addressController;
