
const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    // ==========================================
    // PATIENT DETAILS
    // ==========================================

    name: {
      type: String,
      required: [true, "Patient name is required."],
      trim: true,
      maxlength: [100, "Patient name cannot exceed 100 characters."],
    },

    phone: {
      type: String,
      required: [true, "Mobile number is required."],
      trim: true,
      match: [/^[0-9]{10}$/, "Please enter a valid 10-digit mobile number."],
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      maxlength: 150,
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
      enum: {
        values: ["", "Male", "Female", "Other"],
        message: "Invalid gender.",
      },
    },

    // ==========================================
    // PATIENT ADDRESS
    // ==========================================

    address: {
      type: String,
      required: [true, "Patient address is required."],
      trim: true,
      maxlength: [500, "Address cannot exceed 500 characters."],
    },

    // ==========================================
    // APPOINTMENT DETAILS
    // ==========================================

    department: {
      type: String,
      required: [true, "Department is required."],
      trim: true,
    },

    date: {
      type: String,
      required: [true, "Appointment date is required."],
      trim: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Invalid appointment date format."],
    },

    time: {
      type: String,
      trim: true,
      default: "",
    },

    doctor: {
      type: String,
      required: [true, "Doctor name is required."],
      trim: true,
    },

    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: [true, "Doctor ID is required."],
      index: true,
    },

    message: {
      type: String,
      trim: true,
      default: "",
      maxlength: [2000, "Message cannot exceed 2000 characters."],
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
// CONFIRMATION DETAILS
// ==========================================

confirmationRemark: {
  type: String,
  trim: true,
  default: "",
  maxlength: 1000,
},

confirmedAt: {
  type: Date,
  default: null,
},

// ==========================================
// APPOINTMENT FEE
// ==========================================

appointmentFee: {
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

appointmentSchema.index({
  date: 1,
  doctorId: 1,
});

appointmentSchema.index({
  paymentStatus: 1,
  createdAt: -1,
});

// ==========================================
// MODEL
// ==========================================

module.exports =
  mongoose.models.Appointment ||
  mongoose.model("Appointment", appointmentSchema);
