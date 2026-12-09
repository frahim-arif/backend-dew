
const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    // ==========================================
    // PATIENT DETAILS
    // ==========================================

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
      match: /^[0-9]{10}$/,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },

    age: {
      type: String,
      trim: true,
      default: "",
    },

    gender: {
      type: String,
      trim: true,
      default: "",
    },

    // ==========================================
    // APPOINTMENT DETAILS
    // ==========================================

    department: {
      type: String,
      required: true,
      trim: true,
    },

    date: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    time: {
      type: String,
      trim: true,
      default: "",
    },

    doctor: {
      type: String,
      required: true,
      trim: true,
    },

    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
      index: true,
    },

    message: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    address: {
  type: String,
  trim: true,
  required: true,
  maxlength: 500,
},
    // ==========================================
    // APPOINTMENT STATUS
    // ==========================================

    status: {
      type: String,
      enum: [
        "Pending Payment",
        "Pending",
        "Confirmed",
        "Cancelled",
        "Completed",
      ],
      default: "Pending Payment",
      index: true,
    },

    // ==========================================
    // PAYMENT STATUS
    // ==========================================

    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "Refunded"],
      default: "Pending",
      index: true,
    },

    paymentFailureReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },

    // ==========================================
    // PAYMENT AMOUNT
    // Amount is in INR
    // ==========================================

    paymentAmount: {
      type: Number,
      default: 500,
      min: 0,
    },

    // ==========================================
    // RAZORPAY DETAILS
    // ==========================================

    razorpayOrderId: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    razorpayPaymentId: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    razorpaySignature: {
      type: String,
      default: "",
      trim: true,
    },

    // ==========================================
    // PAYMENT DATE
    // ==========================================

    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// DATABASE INDEXES
// ==========================================

appointmentSchema.index({ createdAt: -1 });
appointmentSchema.index({ date: 1, doctorId: 1 });
appointmentSchema.index({ paymentStatus: 1, createdAt: -1 });

// ==========================================
// MODEL
// ==========================================

module.exports = mongoose.model(
  "Appointment",
  appointmentSchema
);
