import express from "express";
import { createOrder, verifyPayment } from "../controllers/order.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/create-razorpay-order", createOrder);
router.post("/verify-payment", verifyPayment);

export default router;
