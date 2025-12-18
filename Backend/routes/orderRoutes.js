const express = require("express");
const router = express.Router();
const Order = require("../models/order");

/* ================= VALIDATION ================= */
const validateOrderData = (data) => {
  if (!data) return { error: "Request body missing" };

  const { name, phone, address, pincode, city, state, services } = data;

  if (!name || !phone || !address || !pincode || !city || !state) {
    return { error: "Required fields missing" };
  }

  const phoneStr = String(phone);
  if (phoneStr.length !== 10 || !/^\d+$/.test(phoneStr)) {
    return { error: "Phone must be 10 digits" };
  }

  if (!Array.isArray(services) || services.length === 0) {
    return { error: "At least one service required" };
  }

  for (const s of services) {
    if (!s.service) return { error: "Service name missing" };
    if (s.quantity == null) return { error: "Service quantity missing" };
    if (s.price == null) return { error: "Service price missing" };

    if (isNaN(Number(s.quantity)) || isNaN(Number(s.price))) {
      return { error: "Service quantity or price invalid" };
    }
  }

  return null;
};

/* ================= PLACE ORDER ================= */
router.post("/place-order", async (req, res) => {
  try {
    console.log("📦 RAW BODY:", req.body);

    const error = validateOrderData(req.body);
    if (error) return res.status(400).json(error);

    // ✅ HARD NORMALIZATION (NO TRUST ON FRONTEND)
    const normalizedOrder = {
      name: req.body.name,
      phone: String(req.body.phone),
      address: req.body.address,
      pincode: String(req.body.pincode),
      city: req.body.city,
      state: req.body.state,
      landmark: req.body.landmark || "",
      paymentMethod: req.body.paymentMethod || "cash",
      totalPrice: Number(req.body.totalPrice),

      services: req.body.services.map((s) => ({
        service: s.service.toLowerCase(),
        quantity: Number(s.quantity),
        price: Number(s.price),
      })),

      status: "pending",
      placedAt: new Date(),
    };

    const newOrder = new Order(normalizedOrder);
    await newOrder.save();

    console.log("✅ ORDER SAVED");

    res.status(201).json({
      success: true,
      order: newOrder,
    });
  } catch (err) {
    console.error("❌ ORDER ERROR:", err.message);
    console.error(err.stack);

    res.status(500).json({
      message: "Order failed",
      error: err.message,
    });
  }
});

/* ================= GET ALL ORDERS ================= */
router.get("/all", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = 10;
    const skip = (page - 1) * limit;

    const { status, orderName, timeFilter } = req.query;
    const query = {};

    // 🔍 Filter by service name
    if (orderName) {
      query["services.service"] = {
        $regex: orderName,
        $options: "i",
      };
    }

    // 🔍 Filter by status
    if (status) {
      query.status = status;
    }

    // 🔍 Time filters
    if (timeFilter === "30days") {
      const date = new Date();
      date.setDate(date.getDate() - 30);
      query.placedAt = { $gte: date };
    } else if (["2025", "2024", "2023"].includes(timeFilter)) {
      const year = Number(timeFilter);
      query.placedAt = {
        $gte: new Date(`${year}-01-01`),
        $lt: new Date(`${year + 1}-01-01`),
      };
    } else if (timeFilter === "older") {
      query.placedAt = { $lt: new Date("2023-01-01") };
    }

    const totalOrders = await Order.countDocuments(query);

    const orders = await Order.find(query)
      .sort({ placedAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      page,
      totalOrders,
      totalPages: Math.ceil(totalOrders / limit),
      orders,
    });
  } catch (err) {
    console.error("❌ FETCH ORDERS ERROR:", err);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
});

/* ================= GET ORDER BY ID ================= */
router.get("/:id", async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.status(200).json(order);
  } catch (err) {
    console.error("❌ FETCH ORDER ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
