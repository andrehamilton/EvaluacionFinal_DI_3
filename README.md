# AulaNova — Sistema de gestión académica

Aplicación web para administrar cursos, usuarios, aulas y notas. El proyecto contiene un frontend Angular y una API REST en Node.js, conectada a MySQL.

## Requisitos

- Node.js y npm compatibles con Angular CLI 22.
- MySQL 8 o compatible.
- Git, si se clonará el repositorio.

## Preparar la base de datos

El backend crea las tablas de aulas y notas al iniciarse, pero necesita que ya existan las tablas base `usuarios` y `cursos`. En MySQL Workbench o en la consola de MySQL, crea la base de datos y las tablas con este esquema:

```sql
CREATE DATABASE IF NOT EXISTS db_examen_di3
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_examen_di3;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('admin', 'profesor', 'estudiante') NOT NULL DEFAULT 'estudiante',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cursos (
  id INT NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(150) NOT NULL,
  descripcion TEXT NULL,
  profesor_id INT NULL,
  estado ENUM('activo', 'inactivo') NOT NULL DEFAULT 'activo',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cursos_nombre (nombre),
  CONSTRAINT fk_curso_profesor FOREIGN KEY (profesor_id)
    REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Al iniciar, la API agrega a `usuarios` las columnas de correo personal y edad, y crea las tablas para aulas, matrículas y notas.

## Configurar y ejecutar el backend

Abre una terminal en la carpeta del proyecto y ejecuta:

```bash
cd backend-examen-di3
npm install
```

Copia `backend-examen-di3/.env.example` como `backend-examen-di3/.env` y completa los datos de tu MySQL. Por ejemplo:

```env
PORT=3000
CORS_ORIGIN=http://localhost:4200
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_clave_de_mysql
DB_NAME=db_examen_di3
JWT_SECRET=escribe_una_clave_larga_y_aleatoria
JWT_EXPIRES_IN=8h
ADMIN_NOMBRE=Administrador IDAT
ADMIN_EMAIL=admin@idat.edu.pe
ADMIN_PASSWORD=elige_una_clave_segura
```

`JWT_SECRET` y `ADMIN_PASSWORD` son valores propios: no uses los textos de ejemplo literalmente. El archivo `.env` está excluido de Git; no lo publiques.

Si MySQL rechaza la autenticación local con un error sobre `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`, agrega `DB_SSL=true` al `.env` del backend y vuelve a iniciarlo.

Para crear la cuenta administradora definida en el archivo `.env`:

```bash
npm run seed
```

Inicia la API:

```bash
npm start
```

La API quedará disponible en `http://localhost:3000/api`. Déjala ejecutándose mientras uses la aplicación. El primer inicio también prepara las tablas adicionales de aulas y notas.

### Datos de demostración (opcional)

Con la base de datos preparada y después del primer inicio de la API, ejecuta desde `backend-examen-di3`:

```bash
npm run seed:demo
```

Esto carga docentes, estudiantes, cursos, aulas y notas de muestra. Las cuentas de demostración usan la contraseña `Alumno123!`. El script puede actualizar los datos de ejemplo si se ejecuta de nuevo.

## Configurar y ejecutar el frontend

Abre otra terminal en la carpeta principal del repositorio:

```bash
npm install
npm start
```

Abre `http://localhost:4200`. El frontend usa por defecto la API `http://localhost:3000/api`, configurada en `src/environments/environment.ts`.

## Funcionalidades

- Inicio de sesión y registro de estudiantes con autenticación JWT.
- Rutas protegidas y control de acceso por rol.
- Gestión de cursos y usuarios mediante la API REST.
- Administración de aulas y matrícula de estudiantes.
- Consulta de notas por bimestre. Los estudiantes solo pueden consultar sus propias notas; solo los administradores pueden editarlas.
- Diseño adaptable para pantallas de escritorio y móviles.

## Compilar para producción

Desde la carpeta principal:

```bash
npm run build
```

Los archivos compilados se generan en `dist/`.

## Estructura principal

```text
src/app/core/       Modelos, servicios, guards e interceptor
src/app/features/   Pantallas de acceso, cursos, aulas, usuarios y perfil
src/app/shared/     Elementos reutilizables, como pipes
backend-examen-di3/ API REST, scripts de datos y configuración de ejemplo
```
