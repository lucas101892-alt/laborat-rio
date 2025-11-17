CREATE DATABASE chat_faculdade CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE chat_faculdade;

CREATE TABLE messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id INT NOT NULL,
    receiver_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
