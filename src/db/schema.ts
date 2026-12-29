import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const rolUsuarioEnum = pgEnum("rol_usuario", [
  "MASTER",
  "BANQUERO",
  "RECOGEDOR",
  "JUGADOR",
]);

export const estadoSuscripcionEnum = pgEnum("estado_suscripcion", [
  "ACTIVA",
  "SUSPENDIDA",
  "CANCELADA",
]);

export const modalidadJugadaEnum = pgEnum("modalidad_jugada", [
  "FIJO",
  "CORRIDO",
  "PARLET",
  "CENTENA",
]);

export const estadoSorteoEnum = pgEnum("estado_sorteo", [
  "ABIERTO",
  "CERRADO",
  "RESULTADO_CONFIRMADO",
  "ANULADO",
]);

export const estadoResultadoEnum = pgEnum("estado_resultado", [
  "CONFIRMADO",
  "RECTIFICADO",
  "ANULADO",
]);

export const estadoJugadaEnum = pgEnum("estado_jugada", [
  "PENDIENTE",
  "APROBADA",
  "RECHAZADA",
  "ANULADA",
]);

export const empresas = pgTable("empresas", {
  id: uuid("id").defaultRandom().primaryKey(),
  nombre: varchar("nombre", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  planSuscripcion: varchar("plan_suscripcion", { length: 40 })
    .notNull()
    .default("PILOTO"),
  estadoSuscripcion: estadoSuscripcionEnum("estado_suscripcion")
    .notNull()
    .default("ACTIVA"),
  timezone: varchar("timezone", { length: 64 })
    .notNull()
    .default("America/New_York"),
  centenaHabilitada: boolean("centena_habilitada").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    empresaId: uuid("empresa_id").references(() => empresas.id),
    recogedorId: uuid("recogedor_id"),
    email: varchar("email", { length: 190 }).notNull().unique(),
    nombre: varchar("nombre", { length: 140 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    rol: rolUsuarioEnum("rol").notNull(),
    activo: boolean("activo").notNull().default(true),
    motivoDesactivacion: text("motivo_desactivacion"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("usuarios_empresa_rol_idx").on(table.empresaId, table.rol),
    index("usuarios_empresa_recogedor_idx").on(
      table.empresaId,
      table.recogedorId
    ),
  ]
);

export const sorteos = pgTable(
  "sorteos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    nombre: varchar("nombre", { length: 140 }).notNull(),
    fechaSorteo: varchar("fecha_sorteo", { length: 10 }).notNull(),
    horaCorteLocal: varchar("hora_corte_local", { length: 8 }).notNull(),
    timezone: varchar("timezone", { length: 64 })
      .notNull()
      .default("America/New_York"),
    cutoffAt: timestamp("cutoff_at", { withTimezone: true }).notNull(),
    estado: estadoSorteoEnum("estado").notNull().default("ABIERTO"),
    motivoCierre: text("motivo_cierre"),
    creadoPorId: uuid("creado_por_id")
      .notNull()
      .references(() => usuarios.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sorteos_empresa_cutoff_idx").on(table.empresaId, table.cutoffAt),
    index("sorteos_empresa_estado_idx").on(table.empresaId, table.estado),
  ]
);

export const resultadosSorteo = pgTable(
  "resultados_sorteo",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    sorteoId: uuid("sorteo_id")
      .notNull()
      .unique()
      .references(() => sorteos.id),
    centena: varchar("centena", { length: 3 }).notNull(),
    fijo: varchar("fijo", { length: 2 }).notNull(),
    corrido1: varchar("corrido_1", { length: 2 }).notNull(),
    corrido2: varchar("corrido_2", { length: 2 }).notNull(),
    estado: estadoResultadoEnum("estado").notNull().default("CONFIRMADO"),
    motivo: text("motivo"),
    confirmadoPorId: uuid("confirmado_por_id")
      .notNull()
      .references(() => usuarios.id),
    confirmadoAt: timestamp("confirmado_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("resultados_sorteo_empresa_idx").on(table.empresaId, table.sorteoId),
  ]
);

export const jugadas = pgTable(
  "jugadas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    sorteoId: uuid("sorteo_id")
      .notNull()
      .references(() => sorteos.id),
    jugadorId: uuid("jugador_id")
      .notNull()
      .references(() => usuarios.id),
    recogedorId: uuid("recogedor_id").references(() => usuarios.id),
    codigoTicket: varchar("codigo_ticket", { length: 32 }).notNull().unique(),
    modalidad: modalidadJugadaEnum("modalidad").notNull(),
    numeros: varchar("numeros", { length: 32 }).notNull(),
    montoCentavos: integer("monto_centavos").notNull(),
    estado: estadoJugadaEnum("estado").notNull().default("PENDIENTE"),
    motivoDecision: text("motivo_decision"),
    decididoPorId: uuid("decidido_por_id").references(() => usuarios.id),
    decididoAt: timestamp("decidido_at", { withTimezone: true }),
    creadoPorId: uuid("creado_por_id")
      .notNull()
      .references(() => usuarios.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("jugadas_empresa_sorteo_idx").on(table.empresaId, table.sorteoId),
    index("jugadas_empresa_recogedor_idx").on(
      table.empresaId,
      table.recogedorId
    ),
    index("jugadas_empresa_jugador_idx").on(table.empresaId, table.jugadorId),
    index("jugadas_empresa_estado_idx").on(table.empresaId, table.estado),
  ]
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    empresaId: uuid("empresa_id").references(() => empresas.id),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => usuarios.id),
    actorRol: rolUsuarioEnum("actor_rol").notNull(),
    entidad: varchar("entidad", { length: 64 }).notNull(),
    entidadId: uuid("entidad_id").notNull(),
    accion: varchar("accion", { length: 64 }).notNull(),
    estadoAnterior: varchar("estado_anterior", { length: 40 }),
    estadoNuevo: varchar("estado_nuevo", { length: 40 }),
    motivo: text("motivo"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_events_empresa_created_idx").on(
      table.empresaId,
      table.createdAt
    ),
    index("audit_events_entidad_idx").on(table.entidad, table.entidadId),
  ]
);

export type RolUsuario = (typeof rolUsuarioEnum.enumValues)[number];
export type ModalidadJugada = (typeof modalidadJugadaEnum.enumValues)[number];
export type EstadoSorteo = (typeof estadoSorteoEnum.enumValues)[number];
export type EstadoJugada = (typeof estadoJugadaEnum.enumValues)[number];
export type EstadoResultado = (typeof estadoResultadoEnum.enumValues)[number];
export type EstadoSuscripcion =
  (typeof estadoSuscripcionEnum.enumValues)[number];
