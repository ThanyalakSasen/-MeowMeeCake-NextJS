import ReviewModel from "@/models/reviewModel";
import { createCrudController } from "@/lib/createCrudController";

const reviewController = createCrudController(ReviewModel, {
  menuKey: "reports",
});

export const { getAll, getById, create, update, remove } = reviewController;
export default reviewController;
