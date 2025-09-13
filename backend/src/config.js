// config.js
import dotenv from "dotenv";
dotenv.config();

export const JWT_SECRET = process.env.JWT_SECRET;
console.log("Loaded JWT_SECRET in config:", JWT_SECRET);
