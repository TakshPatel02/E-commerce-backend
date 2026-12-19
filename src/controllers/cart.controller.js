import mongoose from "mongoose";
import Cart from "../models/cart.model.js";
import Product from "../models/product.model.js";
import { addToCartSchema, updateCartItemSchema } from "../validations/cart.validation.js";

const formatCartResponse = (cart) => {
    const items = cart
        ? cart.items.filter((item) => item.product && item.product.isActive)
        : [];

    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

    return {
        itemCount,
        totalAmount,
        items
    };
};

const getPopulatedCart = async (userId) => {
    return await Cart.findOne({ user: userId }).populate({
        path: "items.product",
        populate: { path: "seller", select: "name email" }
    });
};

const getCart = async (req, res) => {
    try {
        const cart = await getPopulatedCart(req.user.id);

        return res.status(200).json({
            success: true,
            ...formatCartResponse(cart)
        });

    } catch (err) {
        console.error("Get cart error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching cart"
        });
    }
};

const addToCart = async (req, res) => {
    try {
        const validatedData = await addToCartSchema.safeParseAsync(req.body);

        if (!validatedData.success) {
            return res.status(400).json({
                success: false,
                message: validatedData.error.issues[0]?.message || "Validation failed."
            });
        }

        const { productId, quantity } = validatedData.data;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const product = await Product.findOne({ _id: productId, isActive: true });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        if (product.stock < 1) {
            return res.status(400).json({
                success: false,
                message: "Product is out of stock"
            });
        }

        let cart = await Cart.findOne({ user: req.user.id });

        if (!cart) {
            if (quantity > product.stock) {
                return res.status(400).json({
                    success: false,
                    message: `Only ${product.stock} item(s) available in stock`
                });
            }

            cart = await Cart.create({
                user: req.user.id,
                items: [{ product: productId, quantity }]
            });
        } else {
            const existingItem = cart.items.find(
                (item) => item.product.toString() === productId
            );

            if (existingItem) {
                const newQuantity = existingItem.quantity + quantity;

                if (newQuantity > product.stock) {
                    return res.status(400).json({
                        success: false,
                        message: `Cannot add ${quantity} more. Only ${product.stock} item(s) available in stock (${existingItem.quantity} already in cart).`
                    });
                }

                existingItem.quantity = newQuantity;
            } else {
                if (quantity > product.stock) {
                    return res.status(400).json({
                        success: false,
                        message: `Only ${product.stock} item(s) available in stock`
                    });
                }

                cart.items.push({ product: productId, quantity });
            }

            await cart.save();
        }

        const populatedCart = await getPopulatedCart(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Product added to cart",
            ...formatCartResponse(populatedCart)
        });

    } catch (err) {
        console.error("Add to cart error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while adding to cart"
        });
    }
};

const updateCartItemQuantity = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const validatedData = await updateCartItemSchema.safeParseAsync(req.body);

        if (!validatedData.success) {
            return res.status(400).json({
                success: false,
                message: validatedData.error.issues[0]?.message || "Validation failed."
            });
        }

        const { quantity } = validatedData.data;

        const product = await Product.findOne({ _id: productId, isActive: true });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        if (quantity > product.stock) {
            return res.status(400).json({
                success: false,
                message: `Only ${product.stock} item(s) available in stock`
            });
        }

        const cart = await Cart.findOne({ user: req.user.id });

        if (!cart) {
            return res.status(404).json({
                success: false,
                message: "Cart not found"
            });
        }

        const item = cart.items.find(
            (entry) => entry.product.toString() === productId
        );

        if (!item) {
            return res.status(404).json({
                success: false,
                message: "Product not found in cart"
            });
        }

        item.quantity = quantity;
        await cart.save();

        const populatedCart = await getPopulatedCart(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Cart item quantity updated",
            ...formatCartResponse(populatedCart)
        });

    } catch (err) {
        console.error("Update cart error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while updating cart"
        });
    }
};

const removeFromCart = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const cart = await Cart.findOne({ user: req.user.id });

        if (!cart) {
            return res.status(404).json({
                success: false,
                message: "Cart not found"
            });
        }

        const initialLength = cart.items.length;
        cart.items = cart.items.filter(
            (item) => item.product.toString() !== productId
        );

        if (cart.items.length === initialLength) {
            return res.status(404).json({
                success: false,
                message: "Product not found in cart"
            });
        }

        await cart.save();

        const populatedCart = await getPopulatedCart(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Product removed from cart",
            ...formatCartResponse(populatedCart)
        });

    } catch (err) {
        console.error("Remove from cart error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while removing from cart"
        });
    }
};

export {
    getCart,
    addToCart,
    updateCartItemQuantity,
    removeFromCart
};
