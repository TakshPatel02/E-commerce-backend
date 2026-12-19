import crypto from "crypto";
import { razorpayConfig } from "../config/razorpay.js";

export const createRazorpayOrder = async ({ amountInPaise, currency = "INR", receipt }) => {
    const { keyId, keySecret } = razorpayConfig;

    if (!keyId || !keySecret) {
        throw new Error("Razorpay credentials are not configured.");
    }

    const credentials = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
            Authorization: `Basic ${credentials}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            amount: amountInPaise,
            currency,
            receipt
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error?.description || "Failed to create Razorpay order");
    }

    return data;
};

export const verifyRazorpaySignature = ({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) => {
    const { keySecret } = razorpayConfig;

    if (!keySecret) {
        throw new Error("Razorpay credentials are not configured.");
    }

    const expectedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const receivedBuffer = Buffer.from(razorpaySignature, "utf8");

    if (expectedBuffer.length !== receivedBuffer.length) {
        return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
};
