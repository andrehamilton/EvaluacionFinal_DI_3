export interface Curso {
  id: number | string;
  nombre: string;
  descripcion: string;
  profesorId?: number | string | null;
  profesor?: string;
  estado?: 'activo' | 'inactivo';
}

export type CrearCurso = Omit<Curso, 'id'>;
export type ActualizarCurso = Partial<CrearCurso>;
