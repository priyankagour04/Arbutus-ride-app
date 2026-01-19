const express = require("express");
const router = express.Router();
const rideController = require("../controller/rideController");

router.post("/request", rideController.createRideRequest);
router.get("/details/:id", rideController.getRideDetails);

router.patch("/:id/accept", rideController.acceptRide);
router.patch("/:id/reject", rideController.rejectRide);

router.patch("/:id/start", rideController.startRide);
router.patch("/:id/complete", rideController.completeRide);
router.patch("/:id/cancel", rideController.cancelRide);

router.get("/active", rideController.getActiveRides);
router.get("/drivers/:id/ride-history", rideController.getDriverRideHistory);

module.exports = router;
