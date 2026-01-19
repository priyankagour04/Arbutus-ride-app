# Ride Matching Backend System

## Project Overview
This backend system is designed to manage drivers and ride requests using Node.js, PostgreSQL, PostGIS, and Redis. It supports driver registration, location updates, ride requests, and nearby driver search using geospatial queries.

## Tech Stack
- **Node.js** (Express)
- **PostgreSQL + PostGIS**
- **Redis**
- **Postman (API testing)**

##  Features
- Driver registration and management
- Real-time location updates
- Find nearby drivers using PostGIS
- Ride request and assignment
- Driver status tracking

## Database Schema / Migrations
All database schema is created using SQL migration files located in the `migrations/` folder.

### Migration Files
1. `01_enable_postgis.sql` - Enables PostGIS extension  
2. `02_create_drivers.sql` - Creates drivers table  
3. `03_create_rides.sql` - Creates rides table  

---

## Database Tables

### drivers
| Column | Type | Description |
|--------|------|-------------|
| id | SERIAL PRIMARY KEY | Driver ID |
| name | VARCHAR(100) | Driver name |
| vehicle_type | VARCHAR(50) | Type of vehicle |
| capacity | INT | Passenger capacity |
| location | GEOGRAPHY(Point, 4326) | Driver GPS location |
| status | VARCHAR(20) | Driver availability |
| created_at | TIMESTAMP | Registration time |

### rides
| Column | Type | Description |
|--------|------|-------------|
| id | SERIAL PRIMARY KEY | Ride ID |
| rider_name | VARCHAR(100) | Rider name |
| pickup_location | GEOGRAPHY(Point, 4326) | Pickup GPS location |
| drop_location | GEOGRAPHY(Point, 4326) | Drop GPS location |
| driver_id | INT | Assigned driver ID |
| status | VARCHAR(20) | Ride status |
| created_at | TIMESTAMP | Ride request time |

---

## Setup Instructions

### 1. Clone repository

git clone <repo-url>
