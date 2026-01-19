CREATE TABLE ride_requests (
  id SERIAL PRIMARY KEY,
  passenger_id INT,
  pickup_lat DOUBLE PRECISION,
  pickup_lng DOUBLE PRECISION,
  dropoff_lat DOUBLE PRECISION,
  dropoff_lng DOUBLE PRECISION,
  passenger_count INT,
  status VARCHAR(20) DEFAULT 'pending',
  assigned_driver_id INT,
  attempts INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
