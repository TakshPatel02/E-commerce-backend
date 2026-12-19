import express from "express";
import {
    createOrder,
    verifyPayment,
    getMyOrders,
    getSellerOrders,
    getAllOrders,
    getOrderById,
    updateOrderStatus,
    getAdminStats
} from "../controllers/order.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { isAdmin } from "../middlewares/isAdmin.middleware.js";
import { isAdminOrSalesperson } from "../middlewares/isAdminOrSalesperson.middleware.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/create-razorpay-order", createOrder);
router.post("/verify-payment", verifyPayment);

router.get("/my-orders", getMyOrders);
router.get("/seller", isAdminOrSalesperson, getSellerOrders);

router.get("/admin/stats", isAdmin, getAdminStats);
router.get("/admin/all", isAdmin, getAllOrders);
router.patch("/admin/:id/status", isAdmin, updateOrderStatus);

router.get("/:id", getOrderById);

export default router;
