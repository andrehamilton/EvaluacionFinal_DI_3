export interface Aula {
  id: number;
  nombre: string;
  nivel: string;
  tutorId?: number | string | null;
  tutor?: string | null;
  cantidadAlumnos?: number;
}

export interface AulaDetalle extends Aula {
  alumnos: { id: number; nombre: string; email: string }[];
}

export interface NotasAlumno {
  cursoId: number;
  curso: string;
  bimestre1: number | null;
  practicas1: number | null;
  bimestre2: number | null;
  practicas2: number | null;
  bimestre3: number | null;
  practicas3: number | null;
  bimestre4: number | null;
  practicas4: number | null;
  participacion: number | null;
}

export type ComponenteNota = 'nota' | 'practicas' | 'participacion';
