import express from "express";
import {
    getCart,
    addToCart,
    updateCartItemQuantity,
    removeFromCart
} from "../controllers/cart.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", getCart);
router.post("/", addToCart);
router.patch("/:productId", updateCartItemQuantity);
router.delete("/:productId", removeFromCart);

export default router;
