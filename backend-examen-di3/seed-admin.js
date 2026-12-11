require('dotenv').config();

const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function main() {
  const required = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME', 'ADMIN_NOMBRE', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Faltan variables requeridas en .env: ${missing.join(', ')}`);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME
  });

  try {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await connection.execute(
      `INSERT INTO usuarios (nombre, email, password_hash, rol, activo)
       VALUES (?, ?, ?, 'admin', 1)
       ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), password_hash = VALUES(password_hash), rol = 'admin', activo = 1`,
      [process.env.ADMIN_NOMBRE, process.env.ADMIN_EMAIL, passwordHash]
    );
    console.log(`Administrador ${process.env.ADMIN_EMAIL} creado o actualizado.`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('No se pudo crear el administrador:', error.message);
  process.exitCode = 1;
});
