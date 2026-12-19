import { z } from "zod";

const createProductSchema = z.object({
    name: z.string().trim().min(2, "Product name must be at least 2 characters long."),
    description: z.string().trim().min(5, "Description must be at least 5 characters long."),
    price: z.coerce.number().min(0, "Price must be a non-negative number."),
    stock: z.coerce.number().int().min(0, "Stock must be a non-negative integer.").optional().default(0),
    category: z.string().trim().min(2, "Category is required.")
});

const updateProductSchema = z.object({
    name: z.string().trim().min(2, "Product name must be at least 2 characters long.").optional(),
    description: z.string().trim().min(5, "Description must be at least 5 characters long.").optional(),
    price: z.coerce.number().min(0, "Price must be a non-negative number.").optional(),
    stock: z.coerce.number().int().min(0, "Stock must be a non-negative integer.").optional(),
    category: z.string().trim().min(2, "Category is required.").optional(),
    isActive: z.preprocess((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return val;
    }, z.boolean().optional())
});

export {
    createProductSchema,
    updateProductSchema
};
