
const express = require("express");

const {
  createAppointment,
  getAppointments,
  updateAppointmentStatus,
  editAppointment,
  deleteAppointment,
} = require("../controllers/appointmentController");

const router = express.Router();

router.post("/", createAppointment);

router.get("/", getAppointments);

// Edit appointment
router.put("/:id", editAppointment);

// Confirm / Cancel / Complete
router.put("/:id/status", updateAppointmentStatus);

router.delete("/:id", deleteAppointment);

module.exports = router;
