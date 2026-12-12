require('dotenv').config();

const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET;
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_examen_di3',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

async function ensureSchoolTables() {
  const [personalEmailColumn] = await pool.execute("SHOW COLUMNS FROM usuarios LIKE 'correo_personal'");
  if (!personalEmailColumn.length) await pool.query('ALTER TABLE usuarios ADD COLUMN correo_personal VARCHAR(150) NULL AFTER email');
  const [ageColumn] = await pool.execute("SHOW COLUMNS FROM usuarios LIKE 'edad'");
  if (!ageColumn.length) await pool.query('ALTER TABLE usuarios ADD COLUMN edad TINYINT UNSIGNED NULL AFTER correo_personal');
  const [birthDateColumn] = await pool.execute("SHOW COLUMNS FROM usuarios LIKE 'fecha_nacimiento'");
  if (!birthDateColumn.length) await pool.query('ALTER TABLE usuarios ADD COLUMN fecha_nacimiento DATE NULL AFTER edad');
  await pool.query(`CREATE TABLE IF NOT EXISTS aulas (
    id INT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(80) NOT NULL,
    nivel VARCHAR(80) NOT NULL,
    tutor_id INT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_aulas_nombre (nombre),
    CONSTRAINT fk_aula_tutor FOREIGN KEY (tutor_id) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS aula_alumnos (
    aula_id INT NOT NULL,
    alumno_id INT NOT NULL,
    PRIMARY KEY (aula_id, alumno_id),
    CONSTRAINT fk_aula_alumno_aula FOREIGN KEY (aula_id) REFERENCES aulas(id) ON DELETE CASCADE,
    CONSTRAINT fk_aula_alumno_usuario FOREIGN KEY (alumno_id) REFERENCES usuarios(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS notas_bimestrales (
    id INT NOT NULL AUTO_INCREMENT,
    alumno_id INT NOT NULL,
    curso_id INT NOT NULL,
    bimestre TINYINT NOT NULL,
    nota DECIMAL(4,2) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_nota_alumno_curso_bimestre (alumno_id, curso_id, bimestre),
    CONSTRAINT fk_nota_alumno FOREIGN KEY (alumno_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT fk_nota_curso FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE,
    CONSTRAINT chk_nota_bimestre CHECK (bimestre BETWEEN 1 AND 4),
    CONSTRAINT chk_nota_rango CHECK (nota IS NULL OR (nota >= 0 AND nota <= 20))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  const [columns] = await pool.execute("SHOW COLUMNS FROM notas_bimestrales LIKE 'practicas'");
  if (!columns.length) await pool.query('ALTER TABLE notas_bimestrales ADD COLUMN practicas DECIMAL(4,2) NULL AFTER nota');
  const [participacion] = await pool.execute("SHOW COLUMNS FROM notas_bimestrales LIKE 'participacion'");
  if (!participacion.length) await pool.query('ALTER TABLE notas_bimestrales ADD COLUMN participacion DECIMAL(4,2) NULL AFTER practicas');
  await pool.query(`UPDATE notas_bimestrales n JOIN (
    SELECT alumno_id, curso_id, AVG(participacion) AS participacion
    FROM notas_bimestrales WHERE participacion IS NOT NULL GROUP BY alumno_id, curso_id
  ) p ON p.alumno_id = n.alumno_id AND p.curso_id = n.curso_id
  SET n.participacion = CASE WHEN n.bimestre = 1 THEN p.participacion ELSE NULL END`);
}

function requireJwt(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ error: 'Se requiere un token Bearer.' });
  if (!jwtSecret) return res.status(500).json({ error: 'JWT_SECRET no está configurado.' });
  try {
    req.auth = jwt.verify(match[1], jwtSecret);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.auth?.rol)) return res.status(403).json({ error: 'No tienes permiso para realizar esta acción.' });
    next();
  };
}

function userView(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    email: row.email,
    rol: row.rol,
    activo: Boolean(row.activo)
  };
}

function courseView(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    profesorId: row.profesor_id,
    profesor: row.profesor_nombre || null,
    estado: row.estado
  };
}

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ error: ' email y password son obligatorios.' });
  }
  const [rows] = await pool.execute(
    'SELECT id, nombre, email, password_hash, rol, activo FROM usuarios WHERE email = ? LIMIT 1',
    [email]
  );
  const user = rows[0];
  if (!user || !Boolean(user.activo) || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos, o usuario inactivo.' });
  }
  if (!jwtSecret) return res.status(500).json({ error: 'JWT_SECRET no está configurado.' });
  const usuario = userView(user);
  const token = jwt.sign({ id: user.id, email: user.email, rol: user.rol }, jwtSecret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h'
  });
  return res.json({ token, usuario });
}));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const nombre = typeof req.body?.nombre === 'string' ? req.body.nombre.trim() : '';
  const apellido = typeof req.body?.apellido === 'string' ? req.body.apellido.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body?.password;
  const nombreValido = /^[A-Za-zÀ-ÿ]+(?:[ '-][A-Za-zÀ-ÿ]+)*$/;
  if (!nombre || nombre.length < 2 || nombre.length > 60 || !nombreValido.test(nombre)
    || !apellido || apellido.length < 2 || apellido.length > 60 || !nombreValido.test(apellido)
    || !email || email.length > 150 || typeof password !== 'string' || password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Revisa nombres, apellidos y la contraseña (entre 8 y 72 caracteres).'});
  }
  if (!/^[^\s@]+@aulanova\.edu\.pe$/.test(email)) return res.status(400).json({ error: 'Usa tu correo institucional terminado en @aulanova.edu.pe.' });
  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await pool.execute(
    "INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, 'estudiante', 1)",
    [`${nombre} ${apellido}`, email, passwordHash],
  );
  const [[row]] = await pool.execute('SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?', [result.insertId]);
  const usuario = userView(row);
  const token = jwt.sign({ id: row.id, email: row.email, rol: row.rol }, jwtSecret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });
  res.status(201).json({ token, usuario });
}));

async function perfilView(userId) {
  const [[usuario]] = await pool.execute('SELECT id, nombre, email, correo_personal, edad, fecha_nacimiento, rol FROM usuarios WHERE id = ? AND activo = 1', [userId]);
  if (!usuario) return null;
  let aulas = [];
  if (usuario.rol === 'estudiante') {
    const [rows] = await pool.execute(`SELECT a.id, a.nombre, a.nivel, tutor.nombre AS tutor
      FROM aula_alumnos aa JOIN aulas a ON a.id = aa.aula_id
      LEFT JOIN usuarios tutor ON tutor.id = a.tutor_id
      WHERE aa.alumno_id = ? ORDER BY a.nombre`, [userId]);
    aulas = rows;
  } else if (usuario.rol === 'profesor') {
    const [rows] = await pool.execute(`SELECT a.id, a.nombre, a.nivel, tutor.nombre AS tutor
      FROM aulas a LEFT JOIN usuarios tutor ON tutor.id = a.tutor_id
      WHERE a.tutor_id = ? ORDER BY a.nombre`, [userId]);
    aulas = rows;
  }
  return { id: usuario.id, nombre: usuario.nombre, email: usuario.email, correoPersonal: usuario.correo_personal, edad: usuario.edad, fechaNacimiento: usuario.fecha_nacimiento ? new Date(usuario.fecha_nacimiento).toISOString().slice(0, 10) : null, rol: usuario.rol, aulas };
}

app.get('/api/perfil', requireJwt, asyncRoute(async (req, res) => {
  const perfil = await perfilView(req.auth.id);
  if (!perfil) return res.status(404).json({ error: 'No se encontró el perfil.' });
  res.json(perfil);
}));

app.put('/api/perfil', requireJwt, asyncRoute(async (req, res) => {
  if (req.auth.rol !== 'admin' && req.auth.rol !== 'estudiante') return res.status(403).json({ error: 'No tienes permiso para actualizar el perfil.' });
  if (req.auth.rol === 'estudiante' && Object.keys(req.body || {}).some((key) => key !== 'fechaNacimiento')) return res.status(403).json({ error: 'Los estudiantes solo pueden actualizar su fecha de nacimiento.' });
  const updates = [];
  const values = [];
  if (req.body?.nombre !== undefined) {
    const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
    if (nombre.length < 2 || nombre.length > 120) return res.status(400).json({ error: 'El nombre debe tener entre 2 y 120 caracteres.' });
    updates.push('nombre = ?'); values.push(nombre);
  }
  if (req.body?.correoPersonal !== undefined) {
    const correoPersonal = typeof req.body.correoPersonal === 'string' ? req.body.correoPersonal.trim().toLowerCase() : '';
    if (correoPersonal && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correoPersonal) || correoPersonal.endsWith('@aulanova.edu.pe') || correoPersonal.length > 150)) {
      return res.status(400).json({ error: 'Ingresa un correo personal válido, distinto al institucional.' });
    }
    if (correoPersonal) {
      const [[existente]] = await pool.execute('SELECT id FROM usuarios WHERE correo_personal = ? AND id <> ? LIMIT 1', [correoPersonal, req.auth.id]);
      if (existente) return res.status(409).json({ error: 'Ese correo personal ya está vinculado a otra cuenta.' });
    }
    updates.push('correo_personal = ?'); values.push(correoPersonal || null);
  }
  if (req.body?.edad !== undefined) {
    const edad = req.body.edad === null || req.body.edad === '' ? null : Number(req.body.edad);
    if (edad !== null && (!Number.isInteger(edad) || edad < 5 || edad > 100)) return res.status(400).json({ error: 'La edad debe ser un número entre 5 y 100.' });
    updates.push('edad = ?'); values.push(edad);
  }
  if (req.body?.fechaNacimiento !== undefined) {
    const fecha = req.body.fechaNacimiento === null || req.body.fechaNacimiento === '' ? null : new Date(`${req.body.fechaNacimiento}T00:00:00Z`);
    if (fecha && (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== req.body.fechaNacimiento || fecha > new Date() || fecha < new Date('1900-01-01T00:00:00Z'))) return res.status(400).json({ error: 'Ingresa una fecha de nacimiento válida.' });
    updates.push('fecha_nacimiento = ?'); values.push(fecha ? fecha.toISOString().slice(0, 10) : null);
  }
  if (!updates.length) return res.status(400).json({ error: 'No se enviaron datos para actualizar.' });
  values.push(req.auth.id);
  const [result] = await pool.execute(`UPDATE usuarios SET ${updates.join(', ')} WHERE id = ?`, values);
  if (!result.affectedRows) return res.status(404).json({ error: 'No se encontró el perfil.' });
  res.json(await perfilView(req.auth.id));
}));

const usuarios = express.Router();
usuarios.use(requireJwt);
usuarios.use(requireRoles('admin'));
usuarios.get('/', asyncRoute(async (_req, res) => {
  const [rows] = await pool.execute('SELECT id, nombre, email, rol, activo FROM usuarios ORDER BY id');
  res.json(rows.map(userView));
}));
usuarios.get('/:id', asyncRoute(async (req, res) => {
  const [rows] = await pool.execute('SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.json(userView(rows[0]));
}));
usuarios.get('/:id/aula', requireRoles('admin'), asyncRoute(async (req, res) => {
  const [[usuario]] = await pool.execute('SELECT id, rol FROM usuarios WHERE id = ?', [req.params.id]);
  if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado.' });
  let aulaId = null;
  if (usuario.rol === 'estudiante') {
    const [[asignacion]] = await pool.execute(
      'SELECT aula_id FROM aula_alumnos WHERE alumno_id = ? ORDER BY aula_id LIMIT 1',
      [req.params.id],
    );
    aulaId = asignacion ? Number(asignacion.aula_id) : null;
  } else if (usuario.rol === 'profesor') {
    const [[asignacion]] = await pool.execute(
      'SELECT id FROM aulas WHERE tutor_id = ? LIMIT 1',
      [req.params.id],
    );
    aulaId = asignacion ? Number(asignacion.id) : null;
  }
  res.json({ aulaId });
}));
usuarios.put('/:id/aula', requireRoles('admin'), asyncRoute(async (req, res) => {
  const aulaId = req.body?.aulaId === null || req.body?.aulaId === '' ? null : Number(req.body?.aulaId);
  if (aulaId !== null && (!Number.isInteger(aulaId) || aulaId < 1)) {
    return res.status(400).json({ error: 'Selecciona un aula válida.' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[usuario]] = await connection.execute(
      'SELECT id, rol FROM usuarios WHERE id = ? FOR UPDATE',
      [req.params.id],
    );
    if (!usuario) {
      await connection.rollback();
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }
    if (aulaId !== null && !['estudiante', 'profesor'].includes(usuario.rol)) {
      await connection.rollback();
      return res.status(400).json({ error: 'Solo se puede asignar un aula a estudiantes o docentes.' });
    }
    await connection.execute('DELETE FROM aula_alumnos WHERE alumno_id = ?', [req.params.id]);
    await connection.execute('UPDATE aulas SET tutor_id = NULL WHERE tutor_id = ?', [req.params.id]);

    if (aulaId !== null && usuario.rol === 'estudiante') {
      const [[aula]] = await connection.execute('SELECT id FROM aulas WHERE id = ? FOR UPDATE', [aulaId]);
      if (!aula) {
        await connection.rollback();
        return res.status(404).json({ error: 'El aula seleccionada no existe.' });
      }
      await connection.execute(
        'INSERT INTO aula_alumnos (aula_id, alumno_id) VALUES (?, ?)',
        [aulaId, req.params.id],
      );
    } else if (aulaId !== null && usuario.rol === 'profesor') {
      const [[aula]] = await connection.execute(
        'SELECT id, tutor_id FROM aulas WHERE id = ? FOR UPDATE',
        [aulaId],
      );
      if (!aula) {
        await connection.rollback();
        return res.status(404).json({ error: 'El aula seleccionada no existe.' });
      }
      if (aula.tutor_id !== null && Number(aula.tutor_id) !== Number(req.params.id)) {
        await connection.rollback();
        return res.status(409).json({ error: 'El aula ya tiene otro docente asignado.' });
      }
      await connection.execute('UPDATE aulas SET tutor_id = ? WHERE id = ?', [req.params.id, aulaId]);
    }
    await connection.commit();
    res.json({ aulaId });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));
usuarios.post('/', asyncRoute(async (req, res) => {
  const { nombre, email, password, rol, activo = 1 } = req.body || {};
  if (!nombre || !email) return res.status(400).json({ error: 'nombre y email son obligatorios.' });
  if (rol && !['admin', 'profesor', 'estudiante'].includes(rol)) return res.status(400).json({ error: 'rol inválido.' });
  const temporaryPassword = password || require('crypto').randomBytes(18).toString('base64url');
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  const [result] = await pool.execute(
    'INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, ?, ?)',
    [nombre, email, passwordHash, rol || 'estudiante', activo ? 1 : 0]
  );
  const [rows] = await pool.execute('SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?', [result.insertId]);
  res.status(201).json(userView(rows[0]));
}));
usuarios.put('/:id', asyncRoute(async (req, res) => {
  const { nombre, email, password, rol, activo } = req.body || {};
  if (rol !== undefined && !['admin', 'profesor', 'estudiante'].includes(rol)) return res.status(400).json({ error: 'rol inválido.' });
  const updates = [];
  const values = [];
  for (const [key, value] of [['nombre', nombre], ['email', email], ['rol', rol]]) {
    if (value !== undefined) { updates.push(`${key} = ?`); values.push(value); }
  }
  if (activo !== undefined) { updates.push('activo = ?'); values.push(activo ? 1 : 0); }
  if (password !== undefined && password !== '') { updates.push('password_hash = ?'); values.push(await bcrypt.hash(password, 12)); }
  if (!updates.length) return res.status(400).json({ error: 'No se enviaron campos para actualizar.' });
  values.push(req.params.id);
  const [result] = await pool.execute(`UPDATE usuarios SET ${updates.join(', ')} WHERE id = ?`, values);
  if (!result.affectedRows) return res.status(404).json({ error: 'Usuario no encontrado.' });
  const [rows] = await pool.execute('SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?', [req.params.id]);
  res.json(userView(rows[0]));
}));
usuarios.delete('/:id', asyncRoute(async (req, res) => {
  const [result] = await pool.execute('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.status(204).end();
}));
app.use('/api/usuarios', usuarios);

const courseSelect = `SELECT c.id, c.nombre, c.descripcion, c.profesor_id, c.estado,
  u.nombre AS profesor_nombre FROM cursos c LEFT JOIN usuarios u ON c.profesor_id = u.id`;
const cursos = express.Router();
cursos.use(requireJwt);
cursos.use(requireRoles('admin'));
cursos.get('/', asyncRoute(async (_req, res) => {
  const [rows] = await pool.execute(`${courseSelect} ORDER BY c.id`);
  res.json(rows.map(courseView));
}));
cursos.get('/:id', asyncRoute(async (req, res) => {
  const [rows] = await pool.execute(`${courseSelect} WHERE c.id = ?`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Curso no encontrado.' });
  res.json(courseView(rows[0]));
}));
cursos.post('/', asyncRoute(async (req, res) => {
  const { nombre, descripcion = null, profesorId = null, estado = 'activo' } = req.body || {};
  if (!nombre) return res.status(400).json({ error: 'nombre es obligatorio.' });
  if (!['activo', 'inactivo'].includes(estado)) return res.status(400).json({ error: 'estado inválido.' });
  const [result] = await pool.execute(
    'INSERT INTO cursos (nombre, descripcion, profesor_id, estado) VALUES (?, ?, ?, ?)',
    [nombre, descripcion, profesorId, estado]
  );
  const [rows] = await pool.execute(`${courseSelect} WHERE c.id = ?`, [result.insertId]);
  res.status(201).json(courseView(rows[0]));
}));
cursos.put('/:id', asyncRoute(async (req, res) => {
  const { nombre, descripcion, profesorId, estado } = req.body || {};
  if (estado !== undefined && !['activo', 'inactivo'].includes(estado)) return res.status(400).json({ error: 'estado inválido.' });
  const updates = [];
  const values = [];
  for (const [key, value] of [['nombre', nombre], ['descripcion', descripcion], ['profesor_id', profesorId], ['estado', estado]]) {
    if (value !== undefined) { updates.push(`${key} = ?`); values.push(value); }
  }
  if (!updates.length) return res.status(400).json({ error: 'No se enviaron campos para actualizar.' });
  values.push(req.params.id);
  const [result] = await pool.execute(`UPDATE cursos SET ${updates.join(', ')} WHERE id = ?`, values);
  if (!result.affectedRows) return res.status(404).json({ error: 'Curso no encontrado.' });
  const [rows] = await pool.execute(`${courseSelect} WHERE c.id = ?`, [req.params.id]);
  res.json(courseView(rows[0]));
}));
cursos.delete('/:id', asyncRoute(async (req, res) => {
  const [result] = await pool.execute('DELETE FROM cursos WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Curso no encontrado.' });
  res.status(204).end();
}));
app.use('/api/cursos', cursos);

const aulas = express.Router();
aulas.use(requireJwt);
aulas.get('/', asyncRoute(async (req, res) => {
  const esEstudiante = req.auth.rol === 'estudiante';
  const [rows] = await pool.execute(`SELECT a.id, a.nombre, a.nivel, a.tutor_id AS tutorId,
    u.nombre AS tutor, COUNT(aa.alumno_id) AS cantidadAlumnos
    FROM aulas a LEFT JOIN usuarios u ON u.id = a.tutor_id
    LEFT JOIN aula_alumnos aa ON aa.aula_id = a.id
    ${esEstudiante ? 'JOIN aula_alumnos propia ON propia.aula_id = a.id AND propia.alumno_id = ?' : ''}
    GROUP BY a.id ORDER BY a.nombre`, esEstudiante ? [req.auth.id] : []);
  res.json(rows.map(a => ({ ...a, cantidadAlumnos: Number(a.cantidadAlumnos) })));
}));
aulas.post('/', requireRoles('admin'), asyncRoute(async (req, res) => {
  const { nombre, nivel, tutorId = null } = req.body || {};
  if (!nombre || !nivel) return res.status(400).json({ error: 'nombre y nivel son obligatorios.' });
  if (tutorId !== null) {
    const [[tutor]] = await pool.execute("SELECT id FROM usuarios WHERE id = ? AND rol = 'profesor' AND activo = 1", [tutorId]);
    if (!tutor) return res.status(400).json({ error: 'El tutor debe ser un docente activo.' });
    const [[asignacion]] = await pool.execute('SELECT nombre FROM aulas WHERE tutor_id = ? LIMIT 1', [tutorId]);
    if (asignacion) return res.status(409).json({ error: `Este tutor ya está asignado al aula ${asignacion.nombre}. Cada tutor solo puede estar asignado a un aula.` });
  }
  const [result] = await pool.execute('INSERT INTO aulas (nombre, nivel, tutor_id) VALUES (?, ?, ?)', [nombre, nivel, tutorId]);
  res.status(201).json({ id: result.insertId, nombre, nivel, tutorId, tutor: null, cantidadAlumnos: 0 });
}));
aulas.get('/:id', asyncRoute(async (req, res) => {
  if (req.auth.rol === 'estudiante') {
    const [[pertenece]] = await pool.execute('SELECT 1 FROM aula_alumnos WHERE aula_id = ? AND alumno_id = ?', [req.params.id, req.auth.id]);
    if (!pertenece) return res.status(404).json({ error: 'No tienes acceso a esta aula.' });
  }
  const [[aula]] = await pool.execute(`SELECT a.id, a.nombre, a.nivel, a.tutor_id AS tutorId, u.nombre AS tutor
    FROM aulas a LEFT JOIN usuarios u ON u.id = a.tutor_id WHERE a.id = ?`, [req.params.id]);
  if (!aula) return res.status(404).json({ error: 'Aula no encontrada.' });
  const [alumnos] = await pool.execute(`SELECT u.id, u.nombre, u.email FROM aula_alumnos aa
    JOIN usuarios u ON u.id = aa.alumno_id WHERE aa.aula_id = ? ORDER BY u.nombre`, [req.params.id]);
  res.json({ ...aula, alumnos });
}));
aulas.put('/:id', requireRoles('admin'), asyncRoute(async (req, res) => {
  const { nombre, nivel, tutorId } = req.body || {};
  if (!nombre || !nivel) return res.status(400).json({ error: 'nombre y nivel son obligatorios.' });
  const [[aulaActual]] = await pool.execute('SELECT id FROM aulas WHERE id = ?', [req.params.id]);
  if (!aulaActual) return res.status(404).json({ error: 'Aula no encontrada.' });
  if (tutorId !== null && tutorId !== undefined) {
    const [[tutor]] = await pool.execute("SELECT id FROM usuarios WHERE id = ? AND rol = 'profesor' AND activo = 1", [tutorId]);
    if (!tutor) return res.status(400).json({ error: 'El tutor debe ser un docente activo.' });
    const [[asignacion]] = await pool.execute('SELECT nombre FROM aulas WHERE tutor_id = ? AND id <> ? LIMIT 1', [tutorId, req.params.id]);
    if (asignacion) return res.status(409).json({ error: `Este tutor ya está asignado al aula ${asignacion.nombre}. Cada tutor solo puede estar asignado a un aula.` });
  }
  const [result] = await pool.execute('UPDATE aulas SET nombre = ?, nivel = ?, tutor_id = ? WHERE id = ?', [nombre, nivel, tutorId || null, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Aula no encontrada.' });
  res.json({ id: Number(req.params.id), nombre, nivel, tutorId: tutorId || null });
}));
aulas.put('/:id/alumnos', requireRoles('admin'), asyncRoute(async (req, res) => {
  const alumnoIds = req.body?.alumnoIds;
  if (!Array.isArray(alumnoIds)) return res.status(400).json({ error: 'alumnoIds debe ser una lista.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[aula]] = await connection.execute('SELECT id FROM aulas WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!aula) { await connection.rollback(); return res.status(404).json({ error: 'Aula no encontrada.' }); }
    for (const alumnoId of alumnoIds) {
      const [[alumno]] = await connection.execute("SELECT id FROM usuarios WHERE id = ? AND rol = 'estudiante' AND activo = 1", [alumnoId]);
      if (!alumno) { await connection.rollback(); return res.status(400).json({ error: `El usuario ${alumnoId} no es un alumno activo.` }); }
    }
    await connection.execute('DELETE FROM aula_alumnos WHERE aula_id = ?', [req.params.id]);
    for (const alumnoId of alumnoIds) await connection.execute('INSERT INTO aula_alumnos (aula_id, alumno_id) VALUES (?, ?)', [req.params.id, alumnoId]);
    await connection.commit();
    res.json({ aulaId: Number(req.params.id), alumnoIds });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}));
aulas.get('/:id/alumnos/:alumnoId/notas', asyncRoute(async (req, res) => {
  if (req.auth.rol === 'estudiante' && Number(req.params.alumnoId) !== Number(req.auth.id)) {
    return res.status(403).json({ error: 'Solo puedes consultar tus propias notas.' });
  }
  const [[membership]] = await pool.execute('SELECT 1 FROM aula_alumnos WHERE aula_id = ? AND alumno_id = ?', [req.params.id, req.params.alumnoId]);
  if (!membership) return res.status(404).json({ error: 'El alumno no pertenece a esta aula.' });
  const [rows] = await pool.execute(`SELECT c.id AS cursoId, c.nombre AS curso,
    MAX(CASE WHEN n.bimestre = 1 THEN n.nota END) AS bimestre1,
    MAX(CASE WHEN n.bimestre = 1 THEN n.practicas END) AS practicas1,
    MAX(n.participacion) AS participacion,
    MAX(CASE WHEN n.bimestre = 2 THEN n.nota END) AS bimestre2,
    MAX(CASE WHEN n.bimestre = 2 THEN n.practicas END) AS practicas2,
    MAX(CASE WHEN n.bimestre = 3 THEN n.nota END) AS bimestre3,
    MAX(CASE WHEN n.bimestre = 3 THEN n.practicas END) AS practicas3,
    MAX(CASE WHEN n.bimestre = 4 THEN n.nota END) AS bimestre4,
    MAX(CASE WHEN n.bimestre = 4 THEN n.practicas END) AS practicas4
    FROM cursos c LEFT JOIN notas_bimestrales n ON n.curso_id = c.id AND n.alumno_id = ?
    WHERE c.estado = 'activo' GROUP BY c.id, c.nombre ORDER BY c.nombre`, [req.params.alumnoId]);
  res.json(rows);
}));
aulas.put('/:id/alumnos/:alumnoId/notas', requireRoles('admin', 'profesor'), asyncRoute(async (req, res) => {
  const { cursoId, bimestre, nota, practicas, participacion } = req.body || {};
  if (!cursoId || ![1, 2, 3, 4].includes(Number(bimestre))) return res.status(400).json({ error: 'cursoId y bimestre entre 1 y 4 son obligatorios.' });
  if (participacion !== undefined && Number(bimestre) !== 1) return res.status(400).json({ error: 'La única nota de participación se registra junto al primer bimestre.' });
  for (const [campo, valor] of [['nota', nota], ['practicas', practicas], ['participacion', participacion]]) {
    if (valor !== null && valor !== undefined && (!Number.isFinite(Number(valor)) || Number(valor) < 0 || Number(valor) > 20)) {
      return res.status(400).json({ error: `La nota de ${campo} debe estar entre 0 y 20.` });
    }
  }
  const [[membership]] = await pool.execute('SELECT 1 FROM aula_alumnos WHERE aula_id = ? AND alumno_id = ?', [req.params.id, req.params.alumnoId]);
  if (!membership) return res.status(404).json({ error: 'El alumno no pertenece a esta aula.' });
  if (req.auth.rol === 'profesor') {
    const [[esTutor]] = await pool.execute('SELECT 1 FROM aulas WHERE id = ? AND tutor_id = ?', [req.params.id, req.auth.id]);
    if (!esTutor) return res.status(403).json({ error: 'Solo puedes editar notas de tu aula.' });
  }
  await pool.execute(`INSERT INTO notas_bimestrales (alumno_id, curso_id, bimestre, nota, practicas, participacion)
    VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE
    nota = COALESCE(VALUES(nota), nota), practicas = COALESCE(VALUES(practicas), practicas),
    participacion = COALESCE(VALUES(participacion), participacion)`,
  [req.params.alumnoId, cursoId, bimestre, nota ?? null, practicas ?? null, participacion ?? null]);
  res.json({ alumnoId: Number(req.params.alumnoId), cursoId: Number(cursoId), bimestre: Number(bimestre), nota: nota ?? null, practicas: practicas ?? null, participacion: participacion ?? null });
}));
aulas.delete('/:id', requireRoles('admin'), asyncRoute(async (req, res) => {
  const [result] = await pool.execute('DELETE FROM aulas WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Aula no encontrada.' });
  res.status(204).end();
}));
app.use('/api/aulas', aulas);

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya existe un registro con ese dato único.' });
  if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'La referencia indicada no existe.' });
  res.status(500).json({ error: 'Error interno del servidor.' });
});

async function start() {
  if (!jwtSecret) throw new Error('Configura JWT_SECRET en .env antes de iniciar el servidor.');
  await pool.query('SELECT 1');
  await ensureSchoolTables();
  app.listen(port, () => console.log(`API escuchando en http://localhost:${port}/api`));
}

start().catch(async (error) => {
  console.error('No se pudo iniciar el servidor:', error.message);
  await pool.end();
  process.exitCode = 1;
});
