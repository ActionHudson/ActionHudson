-- Run once on the live database before uploading the new aether files.
-- Logins move from users.auth_token to this table, so each device gets its
-- own session and sessions expire.

CREATE TABLE IF NOT EXISTS user_sessions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY token_hash (token_hash),
    KEY user_id (user_id),
    KEY expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Optional, once the new login works: the old column is no longer used.
-- ALTER TABLE users DROP COLUMN auth_token;
