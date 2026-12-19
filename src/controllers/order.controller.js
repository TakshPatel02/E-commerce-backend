import Cart from "../models/cart.model.js";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import { razorpayConfig } from "../config/razorpay.js";
import { createOrderSchema, verifyPaymentSchema } from "../validations/order.validation.js";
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

export {
    createOrder,
    verifyPayment
};
