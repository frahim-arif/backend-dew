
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

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const normalizeText = (value) =>
  String(value || "").trim().toLowerCase();

const getTodayDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
};

const isValidDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) {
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
  } catch (error) {
    console.error(`${label} Email Error:`, error.message);
  }
};

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const isValidPhone = (phone) =>
  /^[0-9]{10}$/.test(String(phone || "").trim());

const isValidEmail = (email) => {
  if (!email) return true;

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

// ==========================================
// CREATE APPOINTMENT
// ==========================================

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

    // Required fields
    if (
      !name ||
      !phone ||
      !address ||
      !department ||
      !date ||
      !doctor ||
      !doctorId
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required appointment fields.",
      });
    }

    const cleanName = String(name).trim();
    const cleanPhone = String(phone).trim();
    const cleanAddress = String(address).trim();
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!isValidPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10 digit mobile number.",
      });
    }

    if (cleanAddress.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Address cannot exceed 500 characters.",
      });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (!isValidDate(date) || date < getTodayDate()) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid appointment date.",
      });
    }

    if (!isValidObjectId(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID.",
      });
    }

    if (age !== undefined && age !== "") {
      const numericAge = Number(age);

      if (
        !Number.isInteger(numericAge) ||
        numericAge < 1 ||
        numericAge > 120
      ) {
        return res.status(400).json({
          success: false,
          message: "Age must be between 1 and 120.",
        });
      }
    }

    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Patient name is too short.",
      });
    }

    // Check doctor
    const selectedDoctor = await Doctor.findById(doctorId);

    if (!selectedDoctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    if (selectedDoctor.status !== "Active") {
      return res.status(400).json({
        success: false,
        message: "Selected doctor is not available.",
      });
    }

    if (
      normalizeText(selectedDoctor.name) !== normalizeText(doctor) ||
      normalizeText(selectedDoctor.department) !==
        normalizeText(department)
    ) {
      return res.status(400).json({
        success: false,
        message: "Doctor and department do not match.",
      });
    }

    // Create appointment
    const appointment = await Appointment.create({

      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      age: age || "",
      gender: gender || "",
      address: cleanAddress,

      department: selectedDoctor.department,
      date,
      time: time || "",
      doctor: selectedDoctor.name,
      doctorId: selectedDoctor._id,
      message: message || "",

      status: "Pending",
    });

    // Emails
    await sendEmailSafely(
      sendHospitalEmail,
      appointment,
      "Hospital"
    );

    if (appointment.email) {
      await sendEmailSafely(
        sendPatientEmail,
        appointment,
        "Patient"
      );
    }

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully.",
      data: appointment,
    });

  } catch (error) {
    console.error("Create Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while creating appointment.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// ==========================================
// GET ALL APPOINTMENTS
// ==========================================

exports.getAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .select([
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
        "appointmentFee",
        "confirmationRemark",
        "confirmedAt",
        "createdAt",
        "updatedAt",
      ])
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
      message: "Server error while fetching appointments.",
    });
  }
};

// ==========================================
// EDIT APPOINTMENT
// PUT /appointments/:id
// ==========================================

exports.editAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findById(id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const allowedFields = [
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
      "appointmentFee",
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const name = String(
      updates.name ?? appointment.name
    ).trim();

    const phone = String(
      updates.phone ?? appointment.phone
    ).trim();

    const email = String(
      updates.email ?? appointment.email ?? ""
    ).trim().toLowerCase();

    const address = String(
      updates.address ?? appointment.address
    ).trim();

    const age = updates.age ?? appointment.age ?? "";

    const gender = updates.gender ?? appointment.gender ?? "";

    const date = updates.date ?? appointment.date;

    const time = String(
      updates.time ?? appointment.time ?? ""
    ).trim();

    const message = updates.message ?? appointment.message ?? "";

    if (!name || name.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid patient name.",
      });
    }

    if (!isValidPhone(phone)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10 digit mobile number.",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (!address || address.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid address (maximum 500 characters).",
      });
    }

    if (age !== "") {
      const numericAge = Number(age);

      if (
        !Number.isInteger(numericAge) ||
        numericAge < 1 ||
        numericAge > 120
      ) {
        return res.status(400).json({
          success: false,
          message: "Age must be between 1 and 120.",
        });
      }
    }

    if (!["", "Male", "Female", "Other"].includes(gender)) {
      return res.status(400).json({
        success: false,
        message: "Invalid gender.",
      });
    }

    if (!isValidDate(date) || date < getTodayDate()) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid future appointment date.",
      });
    }

    // Doctor validation
    const currentDoctorId = appointment.doctorId
      ? String(appointment.doctorId._id || appointment.doctorId)
      : "";

    const selectedDoctorId = updates.doctorId || currentDoctorId;

    if (!isValidObjectId(selectedDoctorId)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid doctor.",
      });
    }

    const selectedDoctor = await Doctor.findById(selectedDoctorId);

    if (!selectedDoctor) {
      return res.status(404).json({
        success: false,
        message: "Selected doctor not found.",
      });
    }

    if (selectedDoctor.status !== "Active") {
      return res.status(400).json({
        success: false,
        message: "Selected doctor is inactive.",
      });
    }

    const department =
      updates.department || selectedDoctor.department;

    if (
      normalizeText(department) !==
      normalizeText(selectedDoctor.department)
    ) {
      return res.status(400).json({
        success: false,
        message: "Doctor and department do not match.",
      });
    }

    // Appointment fee validation
    if (updates.appointmentFee !== undefined) {
      const fee = Number(updates.appointmentFee);

      if (!Number.isFinite(fee) || fee < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment fee.",
        });
      }

      appointment.appointmentFee = fee;
    }

    // Update patient details
    appointment.name = name;
    appointment.phone = phone;
    appointment.email = email;
    appointment.age = age;
    appointment.gender = gender;
    appointment.address = address;

    // Update appointment details
    appointment.department = selectedDoctor.department;
    appointment.date = date;
    appointment.time = time;
    appointment.doctor = selectedDoctor.name;
    appointment.doctorId = selectedDoctor._id;
    appointment.message = message;

    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Appointment updated successfully.",
      data: appointment,
    });

  } catch (error) {
    console.error("Edit Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while editing appointment.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// ==========================================
// UPDATE APPOINTMENT STATUS
// PUT /appointments/:id/status
// ==========================================

exports.updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      status,
      date,
      time,
      doctorId,
      department,
      appointmentFee,
      confirmationRemark,
    } = req.body;

    const allowedStatus = [
      "Pending",
      "Confirmed",
      "Cancelled",
      "Completed",
    ];

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status.",
      });
    }

    const appointment = await Appointment.findById(id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    // Confirmation details
    if (status === "Confirmed") {
      const newDate = date || appointment.date;

      const newTime = String(
        time ?? appointment.time ?? ""
      ).trim();

      const currentDoctorId = appointment.doctorId
        ? String(appointment.doctorId._id || appointment.doctorId)
        : "";

      const selectedDoctorId = doctorId || currentDoctorId;

      if (!isValidDate(newDate) || newDate < getTodayDate()) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid future appointment date.",
        });
      }

      if (!newTime) {
        return res.status(400).json({
          success: false,
          message: "Appointment time is required.",
        });
      }

      if (!isValidObjectId(selectedDoctorId)) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid doctor.",
        });
      }

      const selectedDoctor = await Doctor.findById(selectedDoctorId);

      if (!selectedDoctor || selectedDoctor.status !== "Active") {
        return res.status(400).json({
          success: false,
          message: "Selected doctor is unavailable.",
        });
      }

      const newDepartment =
        department || selectedDoctor.department;

      if (
        normalizeText(newDepartment) !==
        normalizeText(selectedDoctor.department)
      ) {
        return res.status(400).json({
          success: false,
          message: "Doctor and department do not match.",
        });
      }

      if (appointmentFee !== undefined) {
        const fee = Number(appointmentFee);

        if (!Number.isFinite(fee) || fee < 0) {
          return res.status(400).json({
            success: false,
            message: "Invalid appointment fee.",
          });
        }

        appointment.appointmentFee = fee;
      }

      appointment.date = newDate;
      appointment.time = newTime;
      appointment.doctor = selectedDoctor.name;
      appointment.doctorId = selectedDoctor._id;
      appointment.department = selectedDoctor.department;

      appointment.confirmationRemark = String(
        confirmationRemark || ""
      ).trim();

      appointment.confirmedAt = new Date();
    }

    appointment.status = status;

    await appointment.save();

    // Send status emails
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
      message: `Appointment ${status.toLowerCase()} successfully.`,
      data: appointment,
    });

  } catch (error) {
    console.error("Update Appointment Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating appointment.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// ==========================================
// DELETE APPOINTMENT
// ==========================================

exports.deleteAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findByIdAndDelete(id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment deleted successfully.",
    });

  } catch (error) {
    console.error("Delete Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting appointment.",
    });
  }
};
