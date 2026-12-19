import mongoose from "mongoose";
import Product from "../models/product.model.js";
import { createProductSchema, updateProductSchema } from "../validations/product.validation.js";
import { uploadBufferToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.util.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getProducts = async (req, res) => {
    try {
        const { search, keyword, category, minPrice, maxPrice } = req.query;
        const filter = { isActive: true };

        if (category && category.trim() !== "") {
            filter.category = {
                $regex: `^${escapeRegex(category.trim())}$`,
                $options: "i"
            };
        }

        const hasMinPrice = minPrice !== undefined && minPrice !== "";
        const hasMaxPrice = maxPrice !== undefined && maxPrice !== "";

        if (hasMinPrice || hasMaxPrice) {
            filter.price = {};

            if (hasMinPrice) {
                const parsedMin = Number(minPrice);
                if (Number.isNaN(parsedMin) || parsedMin < 0) {
                    return res.status(400).json({
                        success: false,
                        message: "minPrice must be a non-negative number."
                    });
                }
                filter.price.$gte = parsedMin;
            }

            if (hasMaxPrice) {
                const parsedMax = Number(maxPrice);
                if (Number.isNaN(parsedMax) || parsedMax < 0) {
                    return res.status(400).json({
                        success: false,
                        message: "maxPrice must be a non-negative number."
                    });
                }
                filter.price.$lte = parsedMax;
            }

            if (
                filter.price.$gte !== undefined &&
                filter.price.$lte !== undefined &&
                filter.price.$gte > filter.price.$lte
            ) {
                return res.status(400).json({
                    success: false,
                    message: "minPrice cannot be greater than maxPrice."
                });
            }
        }

        const searchTerm = (search ?? keyword)?.trim();
        if (searchTerm) {
            const safePattern = escapeRegex(searchTerm);
            filter.$or = [
                { name: { $regex: safePattern, $options: "i" } },
                { description: { $regex: safePattern, $options: "i" } },
                { category: { $regex: safePattern, $options: "i" } }
            ];
        }

        const products = await Product.find(filter)
            .populate("seller", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: products.length,
            products
        });

    } catch (err) {
        console.error("Get products error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching products"
        });
    }
};

const getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const product = await Product.findOne({ _id: id, isActive: true })
            .populate("seller", "name email");

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        return res.status(200).json({
            success: true,
            product
        });

    } catch (err) {
        console.error("Get product error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching product"
        });
    }
};

const getMyProducts = async (req, res) => {
    try {
        const filter = req.user.role === "admin" ? {} : { seller: req.user.id };

        const products = await Product.find(filter)
            .populate("seller", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: products.length,
            products
        });

    } catch (err) {
        console.error("Get seller products error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching seller products"
        });
    }
};

const createProduct = async (req, res) => {
    try {
        const validatedData = await createProductSchema.safeParseAsync(req.body);

        if (!validatedData.success) {
            return res.status(400).json({
                success: false,
                message: validatedData.error.issues[0]?.message || "Validation failed."
            });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one product image is required."
            });
        }

        const uploadedImages = await Promise.all(
            req.files.map((file) => uploadBufferToCloudinary(file.buffer))
        );

        const product = await Product.create({
            ...validatedData.data,
            images: uploadedImages,
            seller: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: "Product created successfully",
            product
        });

    } catch (err) {
        console.error("Create product error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while creating product"
        });
    }
};

const updateProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        if (req.user.role !== "admin" && product.seller.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only update your own products"
            });
        }

        const validatedData = await updateProductSchema.safeParseAsync(req.body);

        if (!validatedData.success) {
            return res.status(400).json({
                success: false,
                message: validatedData.error.issues[0]?.message || "Validation failed."
            });
        }

        Object.assign(product, validatedData.data);

        if (req.files && req.files.length > 0) {
            const uploadedImages = await Promise.all(
                req.files.map((file) => uploadBufferToCloudinary(file.buffer))
            );

            if (req.body.replaceImages === "true") {
                await Promise.all(
                    product.images.map((img) => deleteFromCloudinary(img.publicId))
                );
                product.images = uploadedImages;
            } else {
                product.images.push(...uploadedImages);
            }
        }

        await product.save();

        return res.status(200).json({
            success: true,
            message: "Product updated successfully",
            product
        });

    } catch (err) {
        console.error("Update product error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while updating product"
        });
    }
};

const deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        if (req.user.role !== "admin" && product.seller.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only delete your own products"
            });
        }

        product.isActive = false;
        await product.save();

        return res.status(200).json({
            success: true,
            message: "Product deleted successfully"
        });

    } catch (err) {
        console.error("Delete product error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while deleting product"
        });
    }
};

export {
    getProducts,
    getProductById,
    getMyProducts,
    createProduct,
    updateProduct,
    deleteProduct
};
