-- ============================================================
--  Student Notes BD — Full Database Schema with Reward System
--  Run this file in phpMyAdmin or your MySQL CLI:
--    mysql -u root -p < database.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS student_notes_bd
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE student_notes_bd;

-- ============================================================
-- TABLE: users
-- Stores registered users and their accumulated reward points
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id         INT          AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    email      VARCHAR(150) NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,               -- stored as bcrypt hash
    points     INT          NOT NULL DEFAULT 0,     -- reward points (earned on note approval)
    role       ENUM('user','admin') NOT NULL DEFAULT 'user',
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: notes
-- Stores uploaded PDF notes; admin must approve before visible
-- ============================================================
CREATE TABLE IF NOT EXISTS notes (
    id           INT          AUTO_INCREMENT PRIMARY KEY,
    title        VARCHAR(200) NOT NULL,
    class        ENUM('SSC','HSC','Admission') NOT NULL,
    subject      VARCHAR(100) NOT NULL,
    description  TEXT         NOT NULL,
    file_url     VARCHAR(500) NOT NULL,              -- path like: uploads/note_abc123.pdf
    uploader_id  INT          NOT NULL,
    status       ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (uploader_id) REFERENCES users(id) ON DELETE CASCADE,

    -- Indexes speed up common queries
    INDEX idx_status  (status),
    INDEX idx_class   (class),
    INDEX idx_subject (subject)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: favorites
-- Many-to-many: users can save notes as favourites
-- ============================================================
CREATE TABLE IF NOT EXISTS favorites (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    note_id    INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY unique_fav (user_id, note_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (note_id) REFERENCES notes(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: point_history
-- Audit trail — every time a user earns points, log it here
-- ============================================================
CREATE TABLE IF NOT EXISTS point_history (
    id         INT          AUTO_INCREMENT PRIMARY KEY,
    user_id    INT          NOT NULL,
    note_id    INT          NOT NULL,
    points     INT          NOT NULL DEFAULT 10,
    reason     VARCHAR(200) NOT NULL DEFAULT 'Note approved',
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (note_id) REFERENCES notes(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- SEED: sample approved notes (uploader_id = 1 = admin)
-- ============================================================
INSERT INTO notes (title, class, subject, description, file_url, uploader_id, status) VALUES
('Physics Chapter 1 – Motion',      'SSC', 'Physics',   'Complete notes on motion, velocity and Newton\'s laws.', 'uploads/physics_motion.pdf',  1, 'approved'),
('Math Algebra Full Notes',          'SSC', 'Math',      'Algebra notes covering equations and polynomials.',      'uploads/math_algebra.pdf',    1, 'approved'),
('English Grammar & Writing',        'SSC', 'English',   'Grammar rules, essay writing and comprehension tips.',   'uploads/english_grammar.pdf', 1, 'approved'),
('HSC Chemistry – Organic Chem',     'HSC', 'Chemistry', 'Organic chemistry with reactions and mechanisms.',       'uploads/hsc_organic.pdf',     1, 'approved'),
('Admission GK – Bangladesh History','Admission','General Knowledge','History, geography and current affairs.',  'uploads/admission_gk.pdf',    1, 'approved');
