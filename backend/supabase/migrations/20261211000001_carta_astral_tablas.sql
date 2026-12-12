-- ============================================================
-- Carta astral paga (2026-12-11): tablas PROPIAS, separadas de tarot_*
-- (igual que tarot quedó separado de horóscopo). Nada de esto lee ni
-- escribe tablas de tarot.
--
--   carta_ordenes       una carta pedida (datos de nacimiento + estado)
--   carta_lecturas      el texto generado (versión vigente única por orden)
--   carta_accesos_web   acceso por link: solo el HASH del token (+ copia
--                       cifrada para que el Admin pueda reabrir el link)
--   carta_pdfs          el PDF armado a partir de la página web
--
-- Solo el servidor (clave secreta) las usa: RLS activado y sin políticas.
-- Aplicar con `db query --linked -f` o el MCP, NUNCA `db push`.
-- ============================================================

create table if not exists public.carta_ordenes (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  tipo_orden        text not null default 'venta' check (tipo_orden in ('venta', 'cortesia', 'prueba')),
  estado            text not null default 'formulario_completo' check (estado in (
                      'formulario_completo', 'pago_iniciado', 'pago_aprobado', 'pago_rechazado', 'pago_expirado',
                      'generando', 'lista', 'error')),
  es_prueba         boolean not null default false,
  nombre            text not null,
  email             text,
  telefono          text,
  trato             text check (trato in ('femenino', 'masculino')),
  fecha_nacimiento  date not null,
  hora_nacimiento   text check (hora_nacimiento ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  lugar_nombre      text,
  latitud           double precision not null,
  longitud          double precision not null,
  zona              text not null,
  precio            numeric(10, 2),
  moneda            text not null default 'UYU',
  mp_preference_id  text,
  mp_payment_id     text,
  notas             text
);
create index if not exists carta_ordenes_created_idx on public.carta_ordenes (created_at desc);
create index if not exists carta_ordenes_email_idx on public.carta_ordenes (lower(email));

create table if not exists public.carta_lecturas (
  id              uuid primary key default gen_random_uuid(),
  orden_id        uuid not null references public.carta_ordenes(id) on delete cascade,
  created_at      timestamptz not null default now(),
  es_vigente      boolean not null default true,
  version         text not null,
  modelo          text,
  contenido_json  jsonb not null,
  carta_json      jsonb not null,
  ficha_json      jsonb not null,
  costo_usd       numeric(10, 4),
  avisos          jsonb not null default '[]'::jsonb
);
create unique index if not exists carta_lecturas_vigente_uq on public.carta_lecturas (orden_id) where es_vigente;

create table if not exists public.carta_accesos_web (
  id                  uuid primary key default gen_random_uuid(),
  orden_id            uuid not null unique references public.carta_ordenes(id) on delete cascade,
  token_hash          text not null unique,
  token_cifrado       text,
  estado              text not null default 'activo' check (estado in ('activo', 'revocado')),
  expira_at           timestamptz not null,
  aperturas           integer not null default 0,
  ultima_apertura_at  timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table if not exists public.carta_pdfs (
  id              uuid primary key default gen_random_uuid(),
  orden_id        uuid not null references public.carta_ordenes(id) on delete cascade,
  lectura_id      uuid references public.carta_lecturas(id) on delete set null,
  created_at      timestamptz not null default now(),
  estado          text not null default 'generando' check (estado in ('generando', 'listo', 'error')),
  storage_bucket  text not null default 'carta-pdfs',
  storage_path    text,
  bytes           integer,
  paginas         integer,
  ms              integer,
  error           text
);
create index if not exists carta_pdfs_orden_idx on public.carta_pdfs (orden_id, created_at desc);

alter table public.carta_ordenes     enable row level security;
alter table public.carta_lecturas    enable row level security;
alter table public.carta_accesos_web enable row level security;
alter table public.carta_pdfs        enable row level security;

-- Bucket privado para los PDF (se entregan por proxy desde tuoraculo.uy).
insert into storage.buckets (id, name, public)
values ('carta-pdfs', 'carta-pdfs', false)
on conflict (id) do nothing;
