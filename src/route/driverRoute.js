const express = require("express");
const router = express.Router();
const driverController = require("../controller/driverController");

router.post("/register", driverController.registerDriver);
router.patch("/:id/location", driverController.updateLocation);
router.patch("/:id/status", driverController.updateStatus);
router.get("/:id", driverController.getDriverDetails);

module.exports = router;
