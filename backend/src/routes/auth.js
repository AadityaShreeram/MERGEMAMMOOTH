// routes/auth.js
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import User from '../models/userModel.js';
import { JWT_SECRET } from "../config.js";

const authRouter = Router();
console.log("JWT_SECRET being used routes:", JWT_SECRET);

// Register
authRouter.post('/register', async (req, res) => {
  try {
    const { fullName, username, email, password, phone, deviceId } = req.body;

    // Check existing user
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already in use' });
    }

    // Create new user
    const newUser = new User({
      fullName,
      username,
      email,
      password,
      devices: [{ deviceId, lastSeen: new Date() }]
    });
    await newUser.save();

    // Generate JWT
    const token = jwt.sign({ userId: newUser._id }, JWT_SECRET, { expiresIn: '7d' });

    // Respond
    res.json({
      token,
      user: newUser.toPublicJSON()
    });
  } catch (err) {
    res.status(500).json({ message: 'Registration failed', error: err.message });
  }
});

// Login
authRouter.post('/login', async (req, res) => {
  try {
    const { email, password, deviceId } = req.body;

    // 1. Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // 2. Validate password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // 3. Update devices
    if (deviceId) {
      const device = user.devices.find(d => d.deviceId === deviceId);
      if (device) {
        device.lastSeen = new Date();
      } else {
        user.devices.push({ deviceId, lastSeen: new Date() });
      }
      await user.save();
    }

    // 4. Generate JWT
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });

    // 5. Respond
    res.json({
      token,
      user: user.toPublicJSON()
    });
  } catch (err) {
    res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

export default authRouter;
