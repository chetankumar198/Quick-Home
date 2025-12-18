const express = require("express");
const router = express.Router();
const admin = require("firebase-admin");
const bcrypt = require("bcryptjs");
const User = require("../models/User");


// ---------------- SIGNUP ----------------
router.post("/signup", async (req, res) => {
  const { phone, password, name, email } = req.body;

  try {
    // 1️⃣ Validate basic fields
    if (!phone || !password || !name) {
      return res.status(400).json({ message: "Name, phone, and password are required" });
    }

    if (phone.length !== 10) {
      return res.status(400).json({ message: "Phone must be 10 digits" });
    }

    // 2️⃣ Check if phone exists in DB
    const existingUser = await User.findOne({ phone });
    if (existingUser) {
      return res.status(400).json({ message: "Phone already registered" });
    }

    // 3️⃣ Create Firebase Auth user (for OTP)
    const firebaseUser = await admin.auth().createUser({
      phoneNumber: `+91${phone}`,
      displayName: name,
      email: email || undefined,
    });

    // 4️⃣ Hash password & save in DB
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      phone,
      email: email || "",
      password: hashedPassword,
    });

    // 5️⃣ Firebase Custom Token (optional)
    const token = await admin.auth().createCustomToken(firebaseUser.uid);

    return res.status(201).json({
      success: true,
      message: "Signup successful",
      user: {
        name: newUser.name,
        phone: newUser.phone,
        email: newUser.email,
      },
      token,
    });

  } catch (error) {
    console.error("Signup Error:", error);
    return res.status(500).json({ message: error.message });
  }
});


// ---------------- LOGIN ----------------
router.post("/login", async (req, res) => {
  const { phone, password } = req.body;

  try {
    // 1️⃣ Find user in DB
    const user = await User.findOne({ phone });
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    // 2️⃣ Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid password" });
    }

    // 3️⃣ Login successful
    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        name: user.name,
        phone: user.phone,
        email: user.email,
      }
    });

  } catch (err) {
    console.error("Login Error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});


module.exports = router;
