import type { Opcion } from '@/components/sistema/selector';

/** Tipos que entregan los controladores de App\Http\Controllers\Escolar. */

export type GrupoResumen = {
    id: number;
    etiqueta: string;
    nivel: string;
    nivel_etiqueta: string;
    plantel_id: number;
};

export type AlumnoFila = {
    id: number;
    matricula: string;
    nombre: string;
    apellido_paterno: string;
    apellido_materno: string | null;
    nombre_completo: string;
    /** Enmascarada sin permiso de datos sensibles. */
    curp: string | null;
    estatus: 'activo' | 'baja' | 'baja_temporal' | 'egresado';
    estatus_etiqueta: string;
    fecha_ingreso: string | null;
    plantel: { id: number; nombre: string } | null;
    grupo: GrupoResumen | null;
    tutor_responsable: string | null;
};

export type TutorDatos = {
    id: number;
    nombre: string;
    apellidos: string | null;
    nombre_completo: string;
    telefono: string | null;
    correo: string | null;
    ocupacion: string | null;
    rfc: string | null;
};

export type TutorVinculado = TutorDatos & {
    parentesco: string | null;
    responsable_pago: boolean;
    contacto_emergencia: boolean;
};

export type InscripcionDatos = {
    id: number;
    ciclo: string | null;
    ciclo_id: number;
    grupo: GrupoResumen | null;
    tipo: string;
    tipo_etiqueta: string;
    estado: 'activa' | 'baja' | 'concluida';
    estado_etiqueta: string;
    fecha: string;
    fecha_baja: string | null;
    motivo_baja: string | null;
};

export type AlumnoDetalle = AlumnoFila & {
    plantel_id: number;
    fecha_nacimiento: string | null;
    edad: number | null;
    sexo: string | null;
    sexo_etiqueta: string | null;
    tipo_sangre: string | null;
    alergias: string | null;
    notas: string | null;
    fecha_baja: string | null;
    motivo_baja: string | null;
    creado_en: string | null;
    tutores: TutorVinculado[];
};

export type AlumnoResumen = AlumnoDetalle & {
    inscripciones: InscripcionDatos[];
};

/** Opción de grupo con ocupación (OpcionesEscolares::grupo). */
export type OpcionGrupo = Opcion & {
    valor: number;
    plantel_id: number;
    ciclo_id: number;
    nivel: string;
    inscritos: number;
    cupo: number;
};

export type OpcionPlantel = Opcion & {
    valor: number;
    niveles: string[];
    activo: boolean;
};

export type CatalogosAlumno = {
    parentescos: Opcion[];
    sexos: Opcion[];
    tiposSangre: Opcion[];
};

export type AlumnoBusqueda = {
    id: number;
    nombre: string;
    matricula: string;
    plantel_id: number;
    plantel: string;
    estatus: string;
    estatus_etiqueta: string;
    grupo: string | null;
};

export type TutorBusqueda = TutorDatos & { alumnos_count: number };
