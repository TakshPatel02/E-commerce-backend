import mongoose from "mongoose";
import Cart from "../models/cart.model.js";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import User from "../models/user.model.js";
import { razorpayConfig } from "../config/razorpay.js";
import {
    createOrderSchema,
    verifyPaymentSchema,
    updateOrderStatusSchema
} from "../validations/order.validation.js";
import { createRazorpayOrder, verifyRazorpaySignature } from "../utils/razorpay.util.js";

const createOrder = async (req, res) => {
    try {
        const validatedData = await createOrderSchema.safeParseAsync(req.body);

        if (!validatedData.success) {
            return res.status(400).json({
                success: false,
                message: validatedData.error.issues[0]?.message || "Validation failed."
            });
        }

        const cart = await Cart.findOne({ user: req.user.id }).populate("items.product");

        if (!cart || cart.items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Your cart is empty."
            });
        }

        const orderItems = [];
        let totalAmount = 0;

        for (const item of cart.items) {
            const product = item.product;

            if (!product || !product.isActive) {
                return res.status(400).json({
                    success: false,
                    message: "One or more products in your cart are no longer available."
                });
            }

            if (item.quantity > product.stock) {
                return res.status(400).json({
                    success: false,
                    message: `Insufficient stock for ${product.name}. Only ${product.stock} available.`
                });
            }

            totalAmount += product.price * item.quantity;

            orderItems.push({
                product: product._id,
                seller: product.seller,
                name: product.name,
                price: product.price,
                image: product.images[0]?.url || null,
                quantity: item.quantity
            });
        }

        const amountInPaise = Math.round(totalAmount * 100);

        if (amountInPaise < 100) {
            return res.status(400).json({
                success: false,
                message: "Order amount must be at least ₹1."
            });
        }

        const razorpayOrder = await createRazorpayOrder({
            amountInPaise,
            currency: "INR",
            receipt: `rcpt_${Date.now()}`
        });

        const order = await Order.create({
            user: req.user.id,
            items: orderItems,
            totalAmount,
            status: "pending",
            payment: {
                razorpayOrderId: razorpayOrder.id
            },
            shippingAddress: validatedData.data.shippingAddress
        });

        return res.status(201).json({
            success: true,
            message: "Razorpay order created successfully",
            keyId: razorpayConfig.keyId,
            razorpayOrder,
            order
        });

    } catch (err) {
        console.error("Create order error:", err);
        return res.status(500).json({
            success: false,
            message: err.message || "Server error while creating order"
        });
    }
};

const verifyPayment = async (req, res) => {
    try {
        const validatedData = await verifyPaymentSchema.safeParseAsync(req.body);

        if (!validatedData.success) {
            return res.status(400).json({
                success: false,
                message: validatedData.error.issues[0]?.message || "Validation failed."
            });
        }

        const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = validatedData.data;

        const order = await Order.findOne({
            "payment.razorpayOrderId": razorpayOrderId,
            user: req.user.id
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        if (order.status === "paid") {
            return res.status(200).json({
                success: true,
                message: "Payment already verified.",
                order
            });
        }

        if (order.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: `Cannot verify payment for an order with status "${order.status}".`
            });
        }

        const isValid = verifyRazorpaySignature({
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature
        });

        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment signature. Payment verification failed."
            });
        }

        order.status = "paid";
        order.payment.razorpayPaymentId = razorpayPaymentId;
        order.payment.razorpaySignature = razorpaySignature;
        order.payment.paidAt = new Date();
        await order.save();

        await Promise.all(
            order.items.map((item) =>
                Product.findByIdAndUpdate(item.product, {
                    $inc: { stock: -item.quantity }
                })
            )
        );

        await Cart.findOneAndUpdate(
            { user: req.user.id },
            { $set: { items: [] } }
        );

        return res.status(200).json({
            success: true,
            message: "Payment verified and order confirmed successfully.",
            order
        });

    } catch (err) {
        console.error("Verify payment error:", err);
        return res.status(500).json({
            success: false,
            message: err.message || "Server error while verifying payment"
        });
    }
};

const getMyOrders = async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user.id })
            .populate("items.seller", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (err) {
        console.error("Get my orders error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching orders"
        });
    }
};

const getSellerOrders = async (req, res) => {
    try {
        const isAdmin = req.user.role === "admin";
        const filter = isAdmin ? {} : { "items.seller": req.user.id };

        const orders = await Order.find(filter)
            .populate("user", "name email")
            .populate("items.seller", "name email")
            .sort({ createdAt: -1 });

        const formattedOrders = isAdmin
            ? orders
            : orders.map((order) => {
                const orderObj = order.toObject();
                const sellerItems = orderObj.items.filter(
                    (item) => item.seller?._id?.toString() === req.user.id
                );
                const sellerSubtotal = sellerItems.reduce(
                    (sum, item) => sum + item.price * item.quantity,
                    0
                );

                return {
                    ...orderObj,
                    items: sellerItems,
                    sellerSubtotal
                };
            });

        return res.status(200).json({
            success: true,
            count: formattedOrders.length,
            orders: formattedOrders
        });

    } catch (err) {
        console.error("Get seller orders error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching seller orders"
        });
    }
};

const getAllOrders = async (req, res) => {
    try {
        const { status } = req.query;
        const allowedStatuses = ["pending", "paid", "shipped", "delivered", "cancelled"];
        const filter = {};

        if (status) {
            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status filter."
                });
            }
            filter.status = status;
        }

        const orders = await Order.find(filter)
            .populate("user", "name email role")
            .populate("items.seller", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (err) {
        console.error("Get all orders error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching all orders"
        });
    }
};

const getOrderById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID"
            });
        }

        const order = await Order.findById(id)
            .populate("user", "name email role")
            .populate("items.seller", "name email");

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        const isAdmin = req.user.role === "admin";
        const isOwner = order.user?._id?.toString() === req.user.id;
        const hasSellerItem = order.items.some(
            (item) => item.seller?._id?.toString() === req.user.id
        );

        if (!isAdmin && !isOwner && !(req.user.role === "salesperson" && hasSellerItem)) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You do not have access to this order"
            });
        }

        if (!isAdmin && !isOwner && req.user.role === "salesperson") {
            const orderObj = order.toObject();
            const sellerItems = orderObj.items.filter(
                (item) => item.seller?._id?.toString() === req.user.id
            );
            const sellerSubtotal = sellerItems.reduce(
                (sum, item) => sum + item.price * item.quantity,
                0
            );

            return res.status(200).json({
                success: true,
                order: {
                    ...orderObj,
                    items: sellerItems,
                    sellerSubtotal
                }
            });
        }

        return res.status(200).json({
            success: true,
            order
        });

    } catch (err) {
        console.error("Get order by ID error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching order"
        });
    }
};

const updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID"
            });
        }

        const validatedData = await updateOrderStatusSchema.safeParseAsync(req.body);

        if (!validatedData.success) {
            return res.status(400).json({
                success: false,
                message: validatedData.error.issues[0]?.message || "Validation failed."
            });
        }

        const order = await Order.findById(id);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        order.status = validatedData.data.status;
        await order.save();

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully",
            order
        });

    } catch (err) {
        console.error("Update order status error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while updating order status"
        });
    }
};

const getAdminStats = async (req, res) => {
    try {
        const [salesAgg, statusAgg, totalOrders, totalUsers, totalProducts] = await Promise.all([
            Order.aggregate([
                { $match: { status: { $in: ["paid", "shipped", "delivered"] } } },
                { $group: { _id: null, totalSales: { $sum: "$totalAmount" }, completedOrders: { $sum: 1 } } }
            ]),
            Order.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ]),
            Order.countDocuments(),
            User.countDocuments(),
            Product.countDocuments({ isActive: true })
        ]);

        const ordersByStatus = {
            pending: 0,
            paid: 0,
            shipped: 0,
            delivered: 0,
            cancelled: 0
        };

        for (const entry of statusAgg) {
            if (entry._id in ordersByStatus) {
                ordersByStatus[entry._id] = entry.count;
            }
        }

        return res.status(200).json({
            success: true,
            stats: {
                totalSales: salesAgg[0]?.totalSales || 0,
                paidOrdersCount: salesAgg[0]?.completedOrders || 0,
                totalOrders,
                totalUsers,
                totalProducts,
                ordersByStatus
            }
        });

    } catch (err) {
        console.error("Get admin stats error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching sales stats"
        });
    }
};

export {
    createOrder,
    verifyPayment,
    getMyOrders,
    getSellerOrders,
    getAllOrders,
    getOrderById,
    updateOrderStatus,
    getAdminStats
};
