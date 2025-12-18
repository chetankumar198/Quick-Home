const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true, unique: true },
  email: { type: String, required: false },  // email optional
  password: { type: String, required: true },
});

// Prevent OverwriteModelError in dev / serverless
module.exports =
  mongoose.models.User || mongoose.model("User", userSchema);
