export const isAdminOrSalesperson = async (req, res, next) => {
    try {
        const user = req.user;

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
        }

        if (user.role !== "admin" && user.role !== "salesperson") {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Admins or Salespersons only"
            });
        }

        next();

    } catch (err) {
        console.error("Role middleware error:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
