-- Runs once, on the first container start.
-- A separate database for the integration tests, so tests never touch dev data.
CREATE DATABASE IF NOT EXISTS bloodsheba_test
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
GRANT ALL PRIVILEGES ON bloodsheba_test.* TO 'bloodsheba'@'%';
FLUSH PRIVILEGES;
