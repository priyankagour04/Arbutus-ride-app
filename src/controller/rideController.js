const pool = require("../config/db");
const redisClient = require("../config/redis");
const { getDistanceFromLatLonInKm } = require("../helper/distanceHelper");
const { successResponse, errorResponse } = require("../helper/responseHandler");

const assignNearestDriver = async (ride) => {
  const { id, pickup_lat, pickup_lng, passenger_count, attempts } = ride;

  const allDrivers = await redisClient.keys("driver:*");

  let nearest = null;
  let minDistance = Infinity;

  for (let key of allDrivers) {
    const driver = await redisClient.hGetAll(key);

    if (driver.status !== "available") continue;
    if (parseInt(driver.capacity) < passenger_count) continue;

    const dist = getDistanceFromLatLonInKm(
      pickup_lat,
      pickup_lng,
      parseFloat(driver.latitude),
      parseFloat(driver.longitude),
    );

    if (dist <= 5 && dist < minDistance) {
      minDistance = dist;
      nearest = {
        id: key.split(":")[1],
        distance: dist,
      };
    }
  }

  // No driver found within 5km
  if (!nearest) {
    await pool.query(
      `UPDATE ride_requests
       SET status='pending', updated_at=NOW()
       WHERE id=$1`,
      [id],
    );

    return { message: "No driver found within 5km" };
  }

  // Assign driver
  await pool.query(
    `UPDATE ride_requests
     SET status='assigned',
         assigned_driver_id=$1,
         attempts = $2,
         updated_at=NOW()
     WHERE id=$3`,
    [nearest.id, (attempts || 0) + 1, id],
  );

  return {
    ride_id: id,
    assigned_driver_id: nearest.id,
    distance: nearest.distance,
    status: "assigned",
  };
};

const createRideRequest = async (req, res) => {
  const { passenger_id, pickup, dropoff, passenger_count } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO ride_requests
       (passenger_id, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, passenger_count)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        passenger_id,
        pickup.lat,
        pickup.lng,
        dropoff.lat,
        dropoff.lng,
        passenger_count,
      ],
    );

    const ride = result.rows[0];

    // assign nearest driver
    const assigned = await assignNearestDriver(ride);

    return successResponse(req, res, assigned, "Ride request created");
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const getRideDetails = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `
      SELECT
        r.id,
        r.passenger_id,
        p.name AS user_name,
        p.phone AS user_phone,
        r.pickup_lat,
        r.pickup_lng,
        r.dropoff_lat,
        r.dropoff_lng,
        r.passenger_count,
        r.status,
        r.assigned_driver_id,
        d.name AS driver_name,
        d.vehicle_type AS driver_vehicle_type,
        d.capacity AS driver_capacity,
        r.attempts,
        r.created_at,
        r.updated_at
      FROM ride_requests r
      LEFT JOIN "user" p ON p.id = r.passenger_id
      LEFT JOIN drivers d ON d.id = r.assigned_driver_id
      WHERE r.id = $1
      `,
      [id],
    );

    if (result.rows.length === 0) {
      return errorResponse(req, res, "Ride not found");
    }

    return successResponse(req, res, result.rows[0], "Ride details fetched");
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const acceptRide = async (req, res) => {
  const { id } = req.params; // ride id
  const driver_id = parseInt(req.body.driver_id);

  try {
    // check ride exists
    const ride = await pool.query(
      `SELECT id, status, assigned_driver_id
       FROM ride_requests
       WHERE id = $1`,
      [id],
    );

    if (ride.rows.length === 0) {
      return errorResponse(req, res, "Ride not found");
    }

    const rideData = ride.rows[0];

    // check ride is assigned to driver
    if (rideData.assigned_driver_id !== driver_id) {
      return errorResponse(
        req,
        res,
        "This ride is not assigned to this driver",
      );
    }

    const driverStatus = await redisClient.hGet(`driver:${driver_id}`, "status");

    if (driverStatus !== "available") {
      // set ride back to pending
      await pool.query(
        `UPDATE ride_requests SET status='pending', assigned_driver_id=NULL, updated_at=NOW() WHERE id=$1`,
        [id]
      );
      return errorResponse(req, res, "Driver is offline. Ride reassigned.");
    }

    // only allow accept if ride is pending or assigned
    if (rideData.status !== "assigned" && rideData.status !== "pending") {
      return errorResponse(
        req,
        res,
        "Ride either already accepted or not assigned yet",
      );
    }

    // update status to accepted
    const result = await pool.query(
      `UPDATE ride_requests
       SET status = 'accepted', updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    return successResponse(
      req,
      res,
      result.rows[0],
      "Ride accepted successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const rejectRide = async (req, res) => {
  const { id } = req.params;
  const driver_id = parseInt(req.body.driver_id);

  try {
    // check ride exists
    const ride = await pool.query(
      `SELECT id, status, assigned_driver_id, attempts
       FROM ride_requests
       WHERE id = $1`,
      [id],
    );

    if (ride.rows.length === 0) {
      return errorResponse(req, res, "Ride not found");
    }

    const rideData = ride.rows[0];

    // check ride is assigned to driver
    if (rideData.assigned_driver_id !== driver_id) {
      return errorResponse(
        req,
        res,
        "This ride is not assigned to this driver",
      );
    }

    // only allow reject if ride is assigned or pending
    if (rideData.status !== "assigned" && rideData.status !== "pending") {
      return errorResponse(
        req,
        res,
        "Ride cannot be rejected now as already accepted",
      );
    }

    // update status to pending and clear driver assignment
    const result = await pool.query(
      `UPDATE ride_requests
       SET status = 'pending',
           assigned_driver_id = NULL,
           attempts = attempts + 1,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    return successResponse(
      req,
      res,
      result.rows[0],
      "Ride rejected successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const startRide = async (req, res) => {
  const { id } = req.params;
  const driver_id = parseInt(req.body.driver_id);

  try {
    const ride = await pool.query(
      `SELECT id, status, assigned_driver_id
       FROM ride_requests
       WHERE id = $1`,
      [id],
    );

    if (ride.rows.length === 0) {
      return errorResponse(req, res, "Ride not found");
    }

    const rideData = ride.rows[0];

    if (rideData.assigned_driver_id !== driver_id) {
      return errorResponse(
        req,
        res,
        "This ride is not assigned to this driver",
      );
    }

    if (rideData.status !== "accepted") {
      return errorResponse(req, res, "Ride must be accepted before starting");
    }

    const result = await pool.query(
      `UPDATE ride_requests
       SET status = 'started', updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    return successResponse(
      req,
      res,
      result.rows[0],
      "Ride started successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const completeRide = async (req, res) => {
  const { id } = req.params;
  const driver_id = parseInt(req.body.driver_id);

  try {
    const ride = await pool.query(
      `SELECT id, status, assigned_driver_id
       FROM ride_requests
       WHERE id = $1`,
      [id],
    );

    if (ride.rows.length === 0) {
      return errorResponse(req, res, "Ride not found");
    }

    const rideData = ride.rows[0];

    if (rideData.assigned_driver_id !== driver_id) {
      return errorResponse(
        req,
        res,
        "This ride is not assigned to this driver",
      );
    }

    if (rideData.status !== "started") {
      return errorResponse(req, res, "Ride must be started before completing");
    }

    const result = await pool.query(
      `UPDATE ride_requests
       SET status = 'completed', updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    return successResponse(
      req,
      res,
      result.rows[0],
      "Ride completed successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const cancelRide = async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  try {
    const ride = await pool.query(
      `SELECT id, status
       FROM ride_requests
       WHERE id = $1`,
      [id],
    );

    if (ride.rows.length === 0) {
      return errorResponse(req, res, "Ride not found");
    }

    //  can cancel from any status
    const result = await pool.query(
      `UPDATE ride_requests
       SET status = 'cancelled',
           cancel_reason = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [reason, id],
    );

    return successResponse(
      req,
      res,
      result.rows[0],
      "Ride cancelled successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const getActiveRides = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        r.id,
        r.passenger_id,
        p.name AS passenger_name,
        r.pickup_lat,
        r.pickup_lng,
        r.dropoff_lat,
        r.dropoff_lng,
        r.passenger_count,
        r.status,
        r.assigned_driver_id,
        d.name AS driver_name,
        d.vehicle_type AS driver_vehicle_type,
        r.created_at,
        r.updated_at
      FROM ride_requests r
      LEFT JOIN "user" p ON p.id = r.passenger_id
      LEFT JOIN drivers d ON d.id = r.assigned_driver_id
      WHERE r.status IN ('pending', 'assigned', 'accepted', 'started')
      ORDER BY r.created_at DESC
      `
    );

    return successResponse(req, res, result.rows, "Active rides fetched");
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const getDriverRideHistory = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `
      SELECT
        r.id,
        r.passenger_id,
        p.name AS passenger_name,
        r.pickup_lat,
        r.pickup_lng,
        r.dropoff_lat,
        r.dropoff_lng,
        r.passenger_count,
        r.status,
        r.created_at,
        r.updated_at
      FROM ride_requests r
      LEFT JOIN "user" p ON p.id = r.passenger_id
      WHERE r.assigned_driver_id = $1
        AND r.status = 'completed'
      ORDER BY r.updated_at DESC
      `,
      [id]
    );

    return successResponse(req, res, result.rows, "Driver ride history fetched");
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};


module.exports = {
  createRideRequest,
  getRideDetails,
  acceptRide,
  rejectRide,
  startRide,
  completeRide,
  cancelRide,
  getActiveRides,
  getDriverRideHistory
};
