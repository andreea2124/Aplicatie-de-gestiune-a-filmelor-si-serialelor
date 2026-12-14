-- Schema Plot, Etapa 11 (plus trailere, Up next și recenzii, după Etapa 12)
-- Rulează automat la prima pornire a containerului de MariaDB
-- (montat în /docker-entrypoint-initdb.d prin docker-compose.yml).
-- Datele de test (catalogul și My List) sunt în seed.sql, care rulează imediat după.

-- Fără această linie, diacriticele se pot salva greșit
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS plot
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE plot;

DROP TABLE IF EXISTS recenzii;
DROP TABLE IF EXISTS lista;
DROP TABLE IF EXISTS catalog;
DROP TABLE IF EXISTS categorii;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  parola_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorii (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(50) NOT NULL UNIQUE
);

-- Catalogul comun de titluri (resursa /filme)
CREATE TABLE catalog (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  categorie_id INT UNSIGNED NULL,
  titlu VARCHAR(100) NOT NULL,
  format ENUM('movie', 'series', 'animation') NOT NULL DEFAULT 'movie',
  an SMALLINT UNSIGNED NULL,
  durata SMALLINT UNSIGNED NULL,
  durataEp SMALLINT UNSIGNED NULL,
  sezoane JSON NULL,
  descriere VARCHAR(1000) NULL,
  imdb VARCHAR(20) NULL,
  poster VARCHAR(80) NULL,
  trailer VARCHAR(20) NULL, -- id-ul video-ului de pe YouTube (scripts/build-trailers.mjs)
  CONSTRAINT fk_catalog_categorie
    FOREIGN KEY (categorie_id) REFERENCES categorii (id) ON DELETE SET NULL,
  INDEX idx_catalog_imdb (imdb),
  INDEX idx_catalog_titlu (titlu)
);

-- My List: elementele utilizatorului (resursa /lista).
-- Numele coloanelor sunt cele ale câmpurilor din API.
CREATE TABLE lista (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  categorie_id INT UNSIGNED NULL,
  catalogId INT UNSIGNED NULL,
  titlu VARCHAR(100) NOT NULL,
  vizionat BOOLEAN NOT NULL DEFAULT FALSE,
  format ENUM('movie', 'series', 'animation') NOT NULL DEFAULT 'movie',
  rating TINYINT UNSIGNED NOT NULL DEFAULT 0,
  episoade INT UNSIGNED NULL,
  manual BOOLEAN NOT NULL DEFAULT FALSE,
  notita VARCHAR(500) NOT NULL DEFAULT '',
  unde VARCHAR(100) NOT NULL DEFAULT '',
  revizionari INT UNSIGNED NOT NULL DEFAULT 0,
  adaugatLa DATETIME(3) NULL,
  vizionatLa DATETIME(3) NULL,
  ordine INT UNSIGNED NULL, -- poziția în „Up next”; NULL = titlul nu e în coadă
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lista_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_lista_categorie
    FOREIGN KEY (categorie_id) REFERENCES categorii (id) ON DELETE SET NULL,
  CONSTRAINT fk_lista_catalog
    FOREIGN KEY (catalogId) REFERENCES catalog (id) ON DELETE SET NULL,
  INDEX idx_lista_user (user_id)
);

-- Recenziile titlurilor din catalog: cel mult una pe utilizator și titlu.
-- Nota nu stă aici: e ratingul din My List al autorului (o singură notă pentru același titlu),
-- iar nota comunității e media ratingurilor din My List ale tuturor utilizatorilor.
CREATE TABLE recenzii (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  catalog_id INT UNSIGNED NOT NULL,
  text VARCHAR(1000) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_recenzie UNIQUE (user_id, catalog_id),
  CONSTRAINT fk_recenzie_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_recenzie_catalog
    FOREIGN KEY (catalog_id) REFERENCES catalog (id) ON DELETE CASCADE,
  INDEX idx_recenzii_catalog (catalog_id)
);

-- Categoriile: aceleași valori și aceeași ordine ca în validation.js și constants.js
INSERT INTO categorii (id, nume) VALUES
  (1, 'Action'), (2, 'Comedy'), (3, 'Drama'), (4, 'Romance'), (5, 'Thriller'), (6, 'SF');

-- Utilizatori demo, parola pentru amândoi: parola123 (hash bcrypt, cost 10).
-- Elementele lor (diferite, ca separarea datelor să se vadă) sunt în seed.sql.
INSERT INTO users (id, nume, email, parola_hash) VALUES
  (1, 'Ana Demo', 'ana@plot.local',
   '$2b$10$lDjas9HX4RQ.2MqOSwyoReOcmJ6VI/PVA4uqG6cS6trJbZ0DgSc8O'),
  (2, 'Bogdan Demo', 'bogdan@plot.local',
   '$2b$10$lDjas9HX4RQ.2MqOSwyoReOcmJ6VI/PVA4uqG6cS6trJbZ0DgSc8O');
