
const mongoose = require("mongoose");

const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");

const {
  sendHospitalEmail,
  sendPatientEmail,
  sendConfirmationEmail,
  sendCompletedEmail,
  sendCancelledEmail,
} = require("../utils/sendEmail");

// ==================================================
// HELPERS
// ==================================================

const normalizeText = (value = "") =>
  String(value).trim().toLowerCase();

const getTodayDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());

const isValidDate = (date) => {
  if (typeof date !== "string") return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
};

const sendEmailSafely = async (emailFunction, appointment, label) => {
  try {
    await emailFunction(appointment);
    console.log(`Email sent: ${label}`);
  } catch (error) {
    console.error(`${label} Email Error:`, error.message);
  }
};

// ==================================================
// CREATE APPOINTMENT
// ==================================================

exports.createAppointment = async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      age,
      gender,
      address,
      department,
      date,
      time,
      doctor,
      doctorId,
      message,
    } = req.body;

    // REQUIRED FIELD VALIDATION

    if (
      !name?.trim() ||
      !phone?.trim() ||
      !address?.trim() ||
      !department?.trim() ||
      !date ||
      !doctor?.trim() ||
      !doctorId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Name, phone, address, department, date, doctor and doctorId are required",
      });
    }

    // CLEAN ADDRESS

    const cleanAddress = address.trim();

    if (cleanAddress.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Address cannot exceed 500 characters",
      });
    }

    // PHONE VALIDATION

    const cleanPhone = phone.trim();

    if (!/^[0-9]{10}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10 digit mobile number",
      });
    }

    // EMAIL VALIDATION

    const cleanEmail = email?.trim().toLowerCase() || "";

    if (
      cleanEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // DOCTOR ID VALIDATION

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID",
      });
    }

    // DATE VALIDATION

    if (!isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date. Use YYYY-MM-DD format.",
      });
    }

    if (date < getTodayDate()) {
      return res.status(400).json({
        success: false,
        message:
          "Past date appointment allowed nahi hai. Aaj ya future date select karein.",
      });
    }

    // AGE VALIDATION

    if (age !== undefined && age !== null && String(age).trim() !== "") {
      const numericAge = Number(age);

      if (
        !Number.isInteger(numericAge) ||
        numericAge < 1 ||
        numericAge > 120
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid age between 1 and 120",
        });
      }
    }

    // FIND DOCTOR

    const selectedDoctor = await Doctor.findById(doctorId);

    if (!selectedDoctor) {
      return res.status(404).json({
        success: false,
        message: "Selected doctor not found",
      });
    }

    // ACTIVE DOCTOR CHECK

    if (selectedDoctor.status !== "Active") {
      return res.status(400).json({
        success: false,
        message: "Selected doctor is currently inactive",
      });
    }

    // DOCTOR NAME CHECK

    if (
      normalizeText(selectedDoctor.name) !== normalizeText(doctor)
    ) {
      return res.status(400).json({
        success: false,
        message: "Selected doctor information does not match",
      });
    }

    // DEPARTMENT CHECK

    if (
      normalizeText(selectedDoctor.department) !==
      normalizeText(department)
    ) {
      return res.status(400).json({
        success: false,
        message: `Selected doctor ${department} department me available nahi hai`,
      });
    }

    // CREATE APPOINTMENT

    const appointment = await Appointment.create({
      name: name.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      age: age ? String(age).trim() : "",
      gender: gender?.trim() || "",
      address: cleanAddress,
      department: selectedDoctor.department,
      date,
      time: time?.trim() || "",
      doctor: selectedDoctor.name,
      doctorId: selectedDoctor._id,
      message: message?.trim() || "",
      status: "Pending",
    });

    // HOSPITAL EMAIL

    await sendEmailSafely(
      sendHospitalEmail,
      appointment,
      "Hospital appointment"
    );

    // PATIENT EMAIL

    if (appointment.email) {
      await sendEmailSafely(
        sendPatientEmail,
        appointment,
        "Patient appointment"
      );
    }

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      data: appointment,
    });
  } catch (error) {
    console.error("Create Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while booking appointment",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// ==================================================
// GET ALL APPOINTMENTS
// ADMIN APPOINTMENTS + ADDRESS + RAZORPAY DETAILS
// ==================================================

exports.getAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .select(
        [
          "name",
          "phone",
          "email",
          "age",
          "gender",
          "address",
          "department",
          "date",
          "time",
          "doctor",
          "doctorId",
          "message",
          "status",
          "paymentStatus",
          "paymentAmount",
          "paymentFailureReason",
          "razorpayOrderId",
          "razorpayPaymentId",
          "razorpaySignature",
          "paidAt",
          "createdAt",
          "updatedAt",
        ].join(" ")
      )
      .populate(
        "doctorId",
        "name specialist department qualification image status"
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (error) {
    console.error("Get Appointments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching appointments",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// ==================================================
// UPDATE APPOINTMENT STATUS + SEND EMAIL
// ==================================================

exports.updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    const allowedStatus = [
      "Pending",
      "Confirmed",
      "Cancelled",
      "Completed",
    ];

    // ID VALIDATION

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    // STATUS VALIDATION

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status",
      });
    }

    // FIND APPOINTMENT

    const appointment = await Appointment.findById(id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // UPDATE STATUS

    appointment.status = status;
    await appointment.save();

    // SEND EMAIL

    if (appointment.email) {
      if (status === "Confirmed") {
        await sendEmailSafely(
          sendConfirmationEmail,
          appointment,
          "Confirmation"
        );
      }

      if (status === "Completed") {
        await sendEmailSafely(
          sendCompletedEmail,
          appointment,
          "Completed"
        );
      }

      if (status === "Cancelled") {
        await sendEmailSafely(
          sendCancelledEmail,
          appointment,
          "Cancelled"
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: `Appointment ${status.toLowerCase()} successfully`,
      data: appointment,
    });
  } catch (error) {
    console.error("Update Appointment Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating appointment",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// ==================================================
// DELETE APPOINTMENT
// ==================================================

exports.deleteAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    const appointment = await Appointment.findByIdAndDelete(id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment deleted successfully",
    });
  } catch (error) {
    console.error("Delete Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting appointment",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};
