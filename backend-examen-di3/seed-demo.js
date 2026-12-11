require('dotenv').config();

const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

const profesores = [
  ['María Fernanda Salazar', 'maria.salazar@aulanova.edu.pe'],
  ['José Luis Mendoza', 'jose.mendoza@aulanova.edu.pe'],
  ['Ana Lucía Torres', 'ana.torres@aulanova.edu.pe'],
  ['Carlos Alberto Rojas', 'carlos.rojas@aulanova.edu.pe'],
  ['Patricia Elena Vega', 'patricia.vega@aulanova.edu.pe'],
];

const alumnos = [
  ['Valentina Castro Ruiz', 'valentina.castro@aulanova.edu.pe'],
  ['Mateo Fernández Silva', 'mateo.fernandez@aulanova.edu.pe'],
  ['Camila Gutiérrez León', 'camila.gutierrez@aulanova.edu.pe'],
  ['Santiago Herrera Díaz', 'santiago.herrera@aulanova.edu.pe'],
  ['Luciana Mendoza Paredes', 'luciana.mendoza@aulanova.edu.pe'],
  ['Thiago Navarro Flores', 'thiago.navarro@aulanova.edu.pe'],
  ['Martina Ortiz Salas', 'martina.ortiz@aulanova.edu.pe'],
  ['Sebastián Ponce Rivas', 'sebastian.ponce@aulanova.edu.pe'],
  ['Abril Quispe Romero', 'abril.quispe@aulanova.edu.pe'],
  ['Diego Ramírez Soto', 'diego.ramirez@aulanova.edu.pe'],
  ['Mía Sánchez Cabrera', 'mia.sanchez@aulanova.edu.pe'],
  ['Gabriel Vargas Medina', 'gabriel.vargas@aulanova.edu.pe'],
];

const cursos = [
  ['Matemática', 'Números, álgebra, geometría y resolución de problemas.', 0],
  ['Comunicación', 'Comprensión lectora, redacción y expresión oral.', 1],
  ['Ciencia y Tecnología', 'Indagación científica, materia, energía y ambiente.', 2],
  ['Ciencias Sociales', 'Historia, geografía y ciudadanía.', 3],
  ['Inglés', 'Vocabulario y comunicación en situaciones cotidianas.', 4],
  ['Arte y Cultura', 'Expresión artística, creatividad y apreciación cultural.', 0],
  ['Educación Física', 'Actividad física, salud y trabajo en equipo.', 3],
  ['Computación', 'Ofimática, pensamiento computacional y ciudadanía digital.', 2],
  ['Tutoría', 'Convivencia escolar, bienestar y orientación académica.', 1],
  ['Educación para el Trabajo', 'Emprendimiento, proyectos y habilidades laborales.', 4],
];

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'db_examen_di3',
  });

  try {
    const passwordHash = await bcrypt.hash('Alumno123!', 10);
    const profesorIds = [];

    for (const [nombre, email] of profesores) {
      const [[actual]] = await connection.execute("SELECT id FROM usuarios WHERE nombre = ? AND rol = 'profesor' LIMIT 1", [nombre]);
      if (actual) {
        await connection.execute("UPDATE usuarios SET email = ?, activo = 1 WHERE id = ?", [email, actual.id]);
      } else {
        await connection.execute("INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, 'profesor', 1)", [nombre, email, passwordHash]);
      }
      const [[profesor]] = await connection.execute('SELECT id FROM usuarios WHERE email = ?', [email]);
      profesorIds.push(profesor.id);
    }

    for (const [nombre, email] of alumnos) {
      const [[actual]] = await connection.execute("SELECT id FROM usuarios WHERE nombre = ? AND rol = 'estudiante' LIMIT 1", [nombre]);
      if (actual) {
        await connection.execute("UPDATE usuarios SET email = ?, activo = 1 WHERE id = ?", [email, actual.id]);
      } else {
        await connection.execute("INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, 'estudiante', 1)", [nombre, email, passwordHash]);
      }
    }

    for (const [nombre, descripcion, profesorIndex] of cursos) {
      const [[cursoExistente]] = await connection.execute('SELECT id FROM cursos WHERE nombre = ? ORDER BY id LIMIT 1', [nombre]);
      if (cursoExistente) {
        await connection.execute("UPDATE cursos SET descripcion = ?, profesor_id = ?, estado = 'activo' WHERE id = ?", [descripcion, profesorIds[profesorIndex], cursoExistente.id]);
      } else {
        await connection.execute("INSERT INTO cursos (nombre, descripcion, profesor_id, estado) VALUES (?, ?, ?, 'activo')", [nombre, descripcion, profesorIds[profesorIndex]]);
      }
    }

    const aulasEjemplo = [
      ['1.º A', 'Primaria · 1.º grado', 0, 0, 3],
      ['1.º B', 'Primaria · 1.º grado', 1, 3, 3],
      ['2.º A', 'Primaria · 2.º grado', 2, 6, 3],
      ['2.º B', 'Primaria · 2.º grado', 3, 9, 3],
    ];
    for (const [nombre, nivel, profesorIndex, inicio, cantidad] of aulasEjemplo) {
      await connection.execute(
        'INSERT INTO aulas (nombre, nivel, tutor_id) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE nivel = VALUES(nivel), tutor_id = VALUES(tutor_id)',
        [nombre, nivel, profesorIds[profesorIndex]],
      );
      const [[aula]] = await connection.execute('SELECT id FROM aulas WHERE nombre = ?', [nombre]);
      const [alumnosAula] = await connection.execute(
        "SELECT id FROM usuarios WHERE rol = 'estudiante' AND email IN (?, ?, ?) ORDER BY email",
        alumnos.slice(inicio, inicio + cantidad).map(alumno => alumno[1]),
      );
      for (const alumno of alumnosAula) {
        await connection.execute('INSERT IGNORE INTO aula_alumnos (aula_id, alumno_id) VALUES (?, ?)', [aula.id, alumno.id]);
        for (const cursoNombre of cursos.map(curso => curso[0])) {
          const [[curso]] = await connection.execute('SELECT id FROM cursos WHERE nombre = ?', [cursoNombre]);
          for (let bimestre = 1; bimestre <= 4; bimestre++) {
            const nota = 12 + ((Number(alumno.id) + bimestre + Number(curso.id)) % 9);
            const practicas = 13 + ((Number(alumno.id) + bimestre * 2 + Number(curso.id)) % 8);
            const participacion = bimestre === 1 ? 14 + ((Number(alumno.id) + Number(curso.id) * 2) % 7) : null;
            await connection.execute(
              `INSERT INTO notas_bimestrales (alumno_id, curso_id, bimestre, nota, practicas, participacion)
               VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE
               practicas = COALESCE(practicas, VALUES(practicas)),
               participacion = COALESCE(participacion, VALUES(participacion))`,
              [alumno.id, curso.id, bimestre, nota, practicas, participacion],
            );
          }
        }
      }
    }

    console.log(`Datos de ejemplo listos: ${alumnos.length} alumnos, ${profesores.length} docentes, ${cursos.length} cursos y ${aulasEjemplo.length} aulas con notas de muestra.`);
    console.log('Clave de acceso para las cuentas de ejemplo: Alumno123!');
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('No se pudieron cargar los datos de ejemplo:', error.message);
  process.exitCode = 1;
});
