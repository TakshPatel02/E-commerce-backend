import { z } from 'zod';

const signupSchema = z.object({
    name: z.string().min(3, 'Name must be at least 3 characters long.'),
    email: z.string().email('Invalid email address.'),
    password: z.string().min(6, 'Password must be at least 6 characters long.'),
    role: z.enum(['user', 'admin', 'salesperson'], { message: 'Role must be "user", "admin", or "salesperson".' })
           .optional()
           .default('user'),
});

const loginSchema = z.object({
    email: z.string().email('Invalid email address.'),
    password: z.string().min(6, 'Password must be at least 6 characters long.'),
})

export {
    signupSchema,
    loginSchema,
}