import mysql from "mysql2/promise";

// Pool-ul refolosește conexiuni, în loc să deschidă una la fiecare cerere
export const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "plot",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "plot",
  charset: "utf8mb4",
  timezone: "Z", // coloanele DATETIME (adaugatLa, vizionatLa) se țin în UTC
  waitForConnections: true,
  connectionLimit: 10,
});
