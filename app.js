require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");

const driverRoutes = require("./src/route/driverRoute");
const ridesRoutes = require("./src/route/rideRoute");

const app = express();
app.use(bodyParser.json());

app.use("/api/drivers", driverRoutes);
app.use("/api/rides", ridesRoutes);

app.listen(3000, () => {
  console.log("Server running on port 3000");
});
