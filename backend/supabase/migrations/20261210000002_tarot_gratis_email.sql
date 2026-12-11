-- Tirada gratis (2026-12-10, Manuel): pedir email (para venderle después) y
-- limitar por email, por conexión (IP) y por dispositivo.
--   · 1 carta por email (normalizado: sin mayúsculas, sin "+algo", Gmail sin puntos).
--   · La IP ya no es única: en Uruguay rota y se comparte (redes móviles).
--     Se limita a pocas cartas por IP por día (en el código).
--   · dispositivo_hash: cookie propia del navegador (solo el hash).
-- Borra las filas de prueba locales (antes de esto no tenían email).

delete from public.tarot_gratis_tiradas where entorno = 'local';

alter table public.tarot_gratis_tiradas
  add column if not exists email            text,
  add column if not exists email_norm       text,
  add column if not exists acepta_marketing boolean not null default false,
  add column if not exists dispositivo_hash text;

drop index if exists public.tarot_gratis_tiradas_ip_uq;
create unique index if not exists tarot_gratis_tiradas_email_uq on public.tarot_gratis_tiradas (entorno, email_norm);
create index if not exists tarot_gratis_tiradas_ip_idx   on public.tarot_gratis_tiradas (entorno, ip_hash, creado desc);
create index if not exists tarot_gratis_tiradas_disp_idx on public.tarot_gratis_tiradas (entorno, dispositivo_hash);
