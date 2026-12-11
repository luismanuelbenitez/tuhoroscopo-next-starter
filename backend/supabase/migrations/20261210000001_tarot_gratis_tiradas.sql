-- Tirada de tarot gratis (2026-12-10, Manuel): una carta gratis por IP.
-- Tabla propia del pipeline gratis: no toca ninguna tabla del tarot pago.
-- Guarda la IP solo como hash (con sal del servidor), nunca la IP en claro.
-- Sin políticas RLS: solo la lee y escribe el servidor (clave secreta).

create table if not exists public.tarot_gratis_tiradas (
  id          uuid primary key default gen_random_uuid(),
  creado      timestamptz not null default now(),
  -- local / preview / production: las pruebas quedan separadas y se pueden borrar.
  entorno     text not null,
  ip_hash     text not null,
  carta_id    uuid not null references public.tarot_cartas(id),
  invertida   boolean not null,
  tema        text not null,
  trato       text,
  texto       jsonb,
  texto_ok    boolean,
  costo_usd   numeric(8,5),
  version     text
);

-- 1 tirada por IP (por entorno).
create unique index if not exists tarot_gratis_tiradas_ip_uq
  on public.tarot_gratis_tiradas (entorno, ip_hash);

alter table public.tarot_gratis_tiradas enable row level security;

comment on table public.tarot_gratis_tiradas is
  'Tirada de tarot gratis (1 carta). Una por IP (hash). Pipeline aparte del tarot pago. 2026-12-10.';
