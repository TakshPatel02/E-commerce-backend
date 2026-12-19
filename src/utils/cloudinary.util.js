import cloudinary from "../config/cloudinary.js";

export const uploadBufferToCloudinary = (buffer, folder = "e-commerce-products") => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type: "image"
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }
                resolve({
                    url: result.secure_url,
                    publicId: result.public_id
                });
            }
        );

        stream.end(buffer);
    });
};

export const deleteFromCloudinary = async (publicId) => {
    return await cloudinary.uploader.destroy(publicId);
};
