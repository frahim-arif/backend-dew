
const express = require("express");

const {
  createAppointment,
  getAppointments,
  updateAppointmentStatus,
  deleteAppointment,
} = require("../controllers/appointmentController");

const router = express.Router();

// ==========================================
// APPOINTMENT ROUTES
// ==========================================

// Create new appointment
router.post("/", createAppointment);

// Get all appointments (Admin)
router.get("/", getAppointments);

// Update appointment status
router.put("/:id/status", updateAppointmentStatus);

// Delete appointment
router.delete("/:id", deleteAppointment);

module.exports = router;
