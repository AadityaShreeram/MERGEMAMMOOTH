// middleware/auth.js
import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';
import { JWT_SECRET } from "../config.js";

// Middleware: optional authentication
export const optionalAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const deviceId = req.headers['x-device-id'];

    if (!deviceId) {
      return res.status(400).json({ message: 'Device ID is required' });
    }

    req.deviceId = deviceId;

    if (token) {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(decoded.userId); // ✅ use userId

      if (user) {
        req.user = user;
        req.isAuthenticated = true;
      }
    }

    req.isAuthenticated = !!req.user;
    next();
  } catch (error) {
    req.isAuthenticated = false;
    next();
  }
};

// Middleware: strict authentication
export const auth = (req, res, next) => {
  const authHeader = req.header("Authorization");
  console.log("JWT_SECRET being used middleware:", JWT_SECRET);

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.log("Authorization header missing or improperly formatted:", authHeader);
    return res.status(401).json({ message: "Access denied. Invalid or missing token." });
  }

  const token = authHeader.split(" ")[1];

  if (!token || token.trim().split(".").length !== 3) {
    console.log("Token is missing or not a valid JWT format:", token);
    return res.status(400).json({ message: "Invalid token format." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.userId) { 
      console.log("Token decoded but 'userId' is missing:", decoded);
      return res.status(400).json({ message: "Invalid token payload." });
    }

    req.user = decoded;
    console.log("Authenticated user:", decoded);
    next();
  } catch (err) {
    console.log("JWT verification failed:", err.message);
    res.status(401).json({ message: "Invalid or expired token." });
  }
};
