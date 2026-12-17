-- =============================================================
-- AI-Based Skin Disease Detection and Smart Skin Health Analysis System
-- MySQL schema additions (XAMPP / phpMyAdmin)
--
-- SAFE, ADDITIVE CHANGES ONLY. Nothing existing is dropped.
-- The existing `users` table keeps its rows; we only add columns.
--
-- Optional: after applying, promote your demo admin account with:
--   UPDATE users SET is_admin = 1 WHERE email = 'your-admin-email';
-- =============================================================

-- 1) Extend the existing users table (additive only)
ALTER TABLE users
  ADD COLUMN full_name VARCHAR(120) NULL,
  ADD COLUMN created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0;

-- 2) Saved AI analyses (powers history, comparison, PDF reports, analytics)
CREATE TABLE IF NOT EXISTS analyses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  image_filename VARCHAR(255) NULL,
  gradcam_filename VARCHAR(255) NULL,
  predicted_class VARCHAR(80) NOT NULL,
  confidence FLOAT NOT NULL,
  top3_json TEXT NULL,
  quality_json TEXT NULL,
  symptoms_json TEXT NULL,
  is_uncertain TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_analyses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3) User feedback shown in the admin dashboard
CREATE TABLE IF NOT EXISTS feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  rating INT NOT NULL,
  comments TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Helpful index for the history page ordering
CREATE INDEX idx_analyses_user_created ON analyses (user_id, created_at);
