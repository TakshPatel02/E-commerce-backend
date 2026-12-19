import express from "express";
import {
    getProducts,
    getProductById,
    getMyProducts,
    createProduct,
    updateProduct,
    deleteProduct
} from "../controllers/product.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { isAdminOrSalesperson } from "../middlewares/isAdminOrSalesperson.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";

const router = express.Router();

router.get("/", getProducts);
router.get("/seller/my-products", authMiddleware, isAdminOrSalesperson, getMyProducts);
router.get("/:id", getProductById);

router.post("/", authMiddleware, isAdminOrSalesperson, upload.array("images", 5), createProduct);
router.patch("/:id", authMiddleware, isAdminOrSalesperson, upload.array("images", 5), updateProduct);
router.delete("/:id", authMiddleware, isAdminOrSalesperson, deleteProduct);

export default router;
