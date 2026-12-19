import { z } from "zod";

const createOrderSchema = z.object({
    shippingAddress: z.object({
        fullName: z.string().trim().min(2, "Full name is required."),
        phone: z.string().trim().min(10, "Valid phone number is required."),
        line1: z.string().trim().min(5, "Address line is required."),
        city: z.string().trim().min(2, "City is required."),
        state: z.string().trim().min(2, "State is required."),
        pincode: z.string().trim().min(4, "Pincode is required.")
    })
});

const verifyPaymentSchema = z.object({
    razorpayOrderId: z.string().trim().min(1, "razorpayOrderId is required."),
    razorpayPaymentId: z.string().trim().min(1, "razorpayPaymentId is required."),
    razorpaySignature: z.string().trim().min(1, "razorpaySignature is required.")
});

const updateOrderStatusSchema = z.object({
    status: z.enum(["pending", "paid", "shipped", "delivered", "cancelled"], {
        message: 'Status must be "pending", "paid", "shipped", "delivered", or "cancelled".'
    })
});

export {
    createOrderSchema,
    verifyPaymentSchema,
    updateOrderStatusSchema
};
