import BannerModel from "@/models/bannersModel";
import { createCrudController } from "@/lib/createCrudController";

const bannersController = createCrudController(BannerModel);

export const { getAll, getById, create, update, remove } = bannersController;
export default bannersController;
