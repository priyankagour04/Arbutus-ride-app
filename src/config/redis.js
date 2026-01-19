const redis = require("redis");

const redisClient = redis.createClient();

redisClient.connect();

redisClient.on("connect", () => {
  console.log("Redis connected");
});

module.exports = redisClient;
