import { Schema, model } from "mongoose";

const orderSchema = new Schema({
    user: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    items: [
        {
            product: {
                type: Schema.Types.ObjectId,
                ref: "Product",
                required: true
            },
            seller: {
                type: Schema.Types.ObjectId,
                ref: "User",
                required: true,
                index: true
            },
            name: {
                type: String
            },
            price: {
                type: Number
            },
            image: {
                type: String
            },
            quantity: {
                type: Number,
                required: true,
                min: 1
            }
        }
    ],
    totalAmount: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ["pending", "paid", "shipped", "delivered", "cancelled"],
        default: "pending"
    },
    payment: {
        razorpayOrderId: {
            type: String,
            unique: true,
            sparse: true
        },
        razorpayPaymentId: {
            type: String
        },
        razorpaySignature: {
            type: String
        },
        paidAt: {
            type: Date
        }
    },
    shippingAddress: {
        fullName: {
            type: String
        },
        phone: {
            type: String
        },
        line1: {
            type: String
        },
        city: {
            type: String
        },
        state: {
            type: String
        },
        pincode: {
            type: String
        }
    }
}, { timestamps: true });

const Order = model("Order", orderSchema);

export default Order;
