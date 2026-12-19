import mongoose from "mongoose";
import Wishlist from "../models/wishlist.model.js";
import Product from "../models/product.model.js";

const getWishlist = async (req, res) => {
    try {
        const wishlist = await Wishlist.findOne({ user: req.user.id })
            .populate({
                path: "products",
                match: { isActive: true },
                populate: { path: "seller", select: "name email" }
            });

        const products = wishlist ? wishlist.products : [];

        return res.status(200).json({
            success: true,
            count: products.length,
            products
        });

    } catch (err) {
        console.error("Get wishlist error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching wishlist"
        });
    }
};

const addToWishlist = async (req, res) => {
    try {
        const { productId } = req.params;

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

        const wishlist = await Wishlist.findOneAndUpdate(
            { user: req.user.id },
            { $addToSet: { products: productId } },
            { new: true, upsert: true }
        ).populate({
            path: "products",
            match: { isActive: true },
            populate: { path: "seller", select: "name email" }
        });

        return res.status(200).json({
            success: true,
            message: "Product added to wishlist",
            count: wishlist.products.length,
            products: wishlist.products
        });

    } catch (err) {
        console.error("Add to wishlist error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while adding to wishlist"
        });
    }
};

const removeFromWishlist = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const wishlist = await Wishlist.findOneAndUpdate(
            { user: req.user.id },
            { $pull: { products: productId } },
            { new: true }
        ).populate({
            path: "products",
            match: { isActive: true },
            populate: { path: "seller", select: "name email" }
        });

        if (!wishlist) {
            return res.status(404).json({
                success: false,
                message: "Wishlist not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Product removed from wishlist",
            count: wishlist.products.length,
            products: wishlist.products
        });

    } catch (err) {
        console.error("Remove from wishlist error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while removing from wishlist"
        });
    }
};

export {
    getWishlist,
    addToWishlist,
    removeFromWishlist
};
