CREATE TABLE drivers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100),
  vehicle_type VARCHAR(50),
  capacity INT,
  location GEOGRAPHY(Point, 4326),
  status VARCHAR(20) DEFAULT 'available',
  created_at TIMESTAMP DEFAULT NOW()
);
