const { response } = require("express");
const pool = require("../config/db");
const redisClient = require("../config/redis");
const { successResponse, errorResponse } = require("../helper/responseHandler");

const registerDriver = async (req, res) => {
  const { name, vehicle_type, capacity } = req.body;

  if (!name || !vehicle_type || !capacity) {
    return errorResponse(req, res, "All fields are required");
  }

  try {
    const result = await pool.query(
      `INSERT INTO drivers (name, vehicle_type, capacity)
       VALUES ($1, $2, $3) 
       RETURNING id, name, vehicle_type, status, created_at`,
      [name, vehicle_type, capacity],
    );

    const driver = result.rows[0];

    // Store driver data in Redis
    await redisClient.hSet(`driver:${driver.id}`, {
      name: String(driver.name),
      vehicle_type: String(driver.vehicle_type),
      capacity: String(driver.capacity),
      status: String(driver.status),
    });

    return successResponse(req, res, driver, "Driver registered successfully");
  } catch (error) {
    return errorResponse(req, res, error.message);
  }
};

updateLocation = async (req, res) => {
  const { id } = req.params;
  const { latitude, longitude } = req.body;

  try {
    const result = await pool.query(
      `
      UPDATE drivers
      SET location = ST_SetSRID(
        ST_MakePoint($1, $2),
        4326
      )::geography
      WHERE id = $3
      RETURNING 
        id,
        name,
        vehicle_type,
        status,
        ST_AsText(location) AS location
      `,
      [longitude, latitude, id],
    );

    await redisClient.hSet(`driver:${id}`, {
      latitude: String(latitude),
      longitude: String(longitude),
    });

    return successResponse(
      req,
      res,
      result.rows[0],
      "Location updated successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const updateStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  // Allowed statuses
  const allowedStatus = ["available", "on_trip", "offline"];

  if (!allowedStatus.includes(status)) {
    return errorResponse(
      req,
      res,
      "Invalid status. Allowed: available, on_trip, offline",
    );
  }

  try {
    const result = await pool.query(
      `
      UPDATE drivers
      SET status = $1
      WHERE id = $2
      RETURNING 
        id,
        name,
        vehicle_type,
        status
      `,
      [status, id],
    );

    await redisClient.hSet(`driver:${id}`, "status", status);

    return successResponse(
      req,
      res,
      result.rows[0],
      "Driver status updated successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

const getDriverDetails = async (req, res) => {
  const { id } = req.params;

  try {
    // fetch from redis
    const redisData = await redisClient.hGetAll(`driver:${id}`);

    if (Object.keys(redisData).length > 0) {
      return successResponse(
        req,
        res,
        {
          id,
          name: redisData.name,
          vehicle_type: redisData.vehicle_type,
          capacity: redisData.capacity,
          latitude: redisData.latitude,
          longitude: redisData.longitude,
          status: redisData.status,
        },
        "Driver details fetched from Redis",
      );
    }

    // fetch from db
    const result = await pool.query(
      `
      SELECT
        id,
        name,
        vehicle_type,
        capacity,
        status,
        created_at,
        ST_AsText(location) AS location
      FROM drivers
      WHERE id = $1
      `,
      [id],
    );

    if (result.rows.length === 0) {
      return errorResponse(req, res, "Driver not found");
    }

    return successResponse(
      req,
      res,
      result.rows[0],
      "Driver details fetched successfully",
    );
  } catch (err) {
    return errorResponse(req, res, err.message);
  }
};

module.exports = {
  registerDriver,
  updateLocation,
  updateStatus,
  getDriverDetails,
};
