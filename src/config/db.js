const { Pool } = require("pg");

const pool = new Pool({
  host: "localhost",
  user: "postgres",
  password: "root@04",
  database: "driver_db",
  port: 5434,
});

module.exports = pool;
