-- Postulaciones de "Píllaro se escribe".
-- Solo el servidor (service_role) puede leer o escribir: RLS activado, sin políticas para nadie más.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.categoria_obra as enum ('poesia', 'cuento', 'reportaje');

create type public.estado_postulacion as enum (
  'pendiente_archivo',
  'recibida',
  'en_revision',
  'finalista',
  'no_seleccionada',
  'descalificada',
  'ganadora'
);

create table public.postulaciones (
  id uuid primary key,
  codigo text unique,
  categoria public.categoria_obra not null,
  estado public.estado_postulacion not null default 'pendiente_archivo',

  nombres text not null,
  apellidos text not null,
  cedula text not null check (cedula ~ '^\d{10}$'),
  fecha_nacimiento date not null,
  edad_al_envio smallint not null check (edad_al_envio between 0 and 120),
  correo text not null,
  celular text not null check (celular ~ '^09\d{8}$'),
  institucion text,

  titulo text not null,
  seudonimo text not null,

  -- Clave del objeto en S3, nunca una URL.
  archivo_key text not null unique,
  archivo_bytes integer not null check (archivo_bytes between 1 and 5242880),
  archivo_sha256 text not null check (archivo_sha256 ~ '^[0-9a-f]{64}$'),
  palabras integer,
  paginas integer,

  alertas jsonb not null default '[]'::jsonb,
  declaraciones jsonb not null,
  version_bases text not null,

  -- Hash del secreto que recibe el navegador para poder confirmar.
  token_hash text not null,

  creado_en timestamptz not null default now(),
  confirmado_en timestamptz,

  constraint una_obra_por_categoria unique (cedula, categoria),
  constraint confirmada_completa check (
    estado = 'pendiente_archivo'
    or (
      codigo is not null
      and confirmado_en is not null
      and palabras is not null
      and paginas is not null
    )
  )
);

create index postulaciones_pendientes on public.postulaciones (creado_en)
  where estado = 'pendiente_archivo';
create index postulaciones_sha256 on public.postulaciones (archivo_sha256);

create table public.representantes (
  postulacion_id uuid primary key references public.postulaciones (id) on delete cascade,
  nombres text not null,
  cedula text not null check (cedula ~ '^\d{10}$'),
  parentesco text not null check (parentesco in ('madre', 'padre', 'tutor', 'otro')),
  celular text not null check (celular ~ '^09\d{8}$'),
  correo text,
  consentimiento_en timestamptz not null
);

create table public.obras_texto (
  postulacion_id uuid primary key references public.postulaciones (id) on delete cascade,
  texto text not null
);

create index obras_texto_parecido on public.obras_texto
  using gin (texto extensions.gin_trgm_ops);

-- Último número usado por categoría. Una secuencia dejaría huecos si una confirmación falla.
create table public.contadores (
  categoria public.categoria_obra primary key,
  ultimo integer not null default 0
);

insert into public.contadores (categoria) values ('poesia'), ('cuento'), ('reportaje');

-- Intentos recientes, para limitar el abuso. La IP y la cédula se guardan solo como hash.
create table public.intentos (
  id bigint generated always as identity primary key,
  origen text not null check (origen in ('ip', 'cedula')),
  hash text not null,
  creado_en timestamptz not null default now()
);

create index intentos_recientes on public.intentos (origen, hash, creado_en);

-- Anota un intento de postulación. Devuelve false si la IP o la cédula ya llegaron a su límite
-- en la última hora; en ese caso no anota nada.
create function public.registrar_intento(
  p_ip_hash text,
  p_cedula_hash text,
  p_limite_ip integer,
  p_limite_cedula integer
) returns boolean
language plpgsql
set search_path = public
as $$
declare
  desde constant timestamptz := now() - interval '1 hour';
begin
  -- Ordena los intentos simultáneos de una misma IP y de una misma cédula.
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 1));
  perform pg_advisory_xact_lock(hashtextextended(p_cedula_hash, 2));

  if (select count(*) from intentos
      where origen = 'ip' and hash = p_ip_hash and creado_en > desde) >= p_limite_ip
    or (select count(*) from intentos
        where origen = 'cedula' and hash = p_cedula_hash and creado_en > desde) >= p_limite_cedula
  then
    return false;
  end if;

  insert into intentos (origen, hash) values ('ip', p_ip_hash), ('cedula', p_cedula_hash);
  return true;
end;
$$;

-- Crea la postulación a la espera de su PDF. Un intento anterior sin terminar se reemplaza;
-- una obra ya recibida, no.
create function public.iniciar_postulacion(
  p_postulacion jsonb,
  p_representante jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  nueva postulaciones := jsonb_populate_record(null::postulaciones, p_postulacion);
  clave_anterior text;
begin
  perform pg_advisory_xact_lock(
    hashtextextended(nueva.cedula || ':' || nueva.categoria::text, 3)
  );

  if exists (
    select 1 from postulaciones
    where cedula = nueva.cedula
      and categoria = nueva.categoria
      and estado <> 'pendiente_archivo'
  ) then
    return jsonb_build_object('resultado', 'repetida');
  end if;

  delete from postulaciones
  where cedula = nueva.cedula and categoria = nueva.categoria
  returning archivo_key into clave_anterior;

  insert into postulaciones (
    id, categoria, nombres, apellidos, cedula, fecha_nacimiento, edad_al_envio, correo, celular,
    institucion, titulo, seudonimo, archivo_key, archivo_bytes, archivo_sha256, declaraciones,
    version_bases, token_hash
  ) values (
    nueva.id, nueva.categoria, nueva.nombres, nueva.apellidos, nueva.cedula,
    nueva.fecha_nacimiento, nueva.edad_al_envio, nueva.correo, nueva.celular, nueva.institucion,
    nueva.titulo, nueva.seudonimo, nueva.archivo_key, nueva.archivo_bytes, nueva.archivo_sha256,
    nueva.declaraciones, nueva.version_bases, nueva.token_hash
  );

  if p_representante is not null then
    insert into representantes (
      postulacion_id, nombres, cedula, parentesco, celular, correo, consentimiento_en
    )
    select nueva.id, r.nombres, r.cedula, r.parentesco, r.celular, r.correo, now()
    from jsonb_populate_record(null::representantes, p_representante) as r;
  end if;

  return jsonb_build_object('resultado', 'ok', 'archivo_anterior', clave_anterior);
end;
$$;

-- Lo que hace falta para revisar el PDF. Sin el token correcto no devuelve nada.
create function public.buscar_para_confirmar(
  p_id uuid,
  p_token_hash text
) returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'categoria', categoria,
    'pendiente', estado = 'pendiente_archivo',
    'codigo', codigo,
    'confirmado_en', confirmado_en,
    'nombres', nombres,
    'apellidos', apellidos,
    'archivo_key', archivo_key,
    'archivo_bytes', archivo_bytes,
    'archivo_sha256', archivo_sha256
  )
  from postulaciones
  where id = p_id and token_hash = p_token_hash;
$$;

-- Da por recibida la postulación: asigna el código, guarda el texto y anota las alertas.
-- Repetir la llamada devuelve el mismo código. Devuelve null si la postulación ya no existe.
create function public.confirmar_postulacion(
  p_id uuid,
  p_token_hash text,
  p_archivo_key text,
  p_palabras integer,
  p_paginas integer,
  p_texto text,
  p_alertas jsonb,
  p_parecido_minimo real
) returns jsonb
language plpgsql
set search_path = public, extensions
as $$
declare
  fila postulaciones;
  numero integer;
  todas jsonb := p_alertas;
  encontrada record;
begin
  select * into fila from postulaciones
  where id = p_id and token_hash = p_token_hash
  for update;

  if not found then
    return null;
  end if;

  if fila.estado = 'pendiente_archivo' then
    for encontrada in
      select p.codigo from postulaciones p
      where p.archivo_sha256 = fila.archivo_sha256
        and p.id <> fila.id
        and p.codigo is not null
    loop
      todas := todas || jsonb_build_object('tipo', 'archivo_identico', 'codigo', encontrada.codigo);
    end loop;

    for encontrada in
      select p.codigo, similarity(o.texto, p_texto) as parecido
      from obras_texto o
      join postulaciones p on p.id = o.postulacion_id
      where p.id <> fila.id
        and p.archivo_sha256 <> fila.archivo_sha256
        and similarity(o.texto, p_texto) >= p_parecido_minimo
    loop
      todas := todas || jsonb_build_object(
        'tipo', 'texto_parecido',
        'codigo', encontrada.codigo,
        'parecido', round(encontrada.parecido::numeric, 2)
      );
    end loop;

    update contadores set ultimo = ultimo + 1
    where categoria = fila.categoria
    returning ultimo into numero;

    insert into obras_texto (postulacion_id, texto) values (fila.id, p_texto);

    update postulaciones set
      estado = 'recibida',
      codigo = upper(left(fila.categoria::text, 3)) || '-'
        || lpad(numero::text, greatest(3, length(numero::text)), '0'),
      archivo_key = p_archivo_key,
      palabras = p_palabras,
      paginas = p_paginas,
      alertas = todas,
      confirmado_en = now()
    where id = fila.id
    returning * into fila;
  end if;

  return jsonb_build_object('codigo', fila.codigo, 'confirmado_en', fila.confirmado_en);
end;
$$;

-- Descarta una postulación cuyo PDF no cumple. Nunca toca una ya recibida.
create function public.descartar_pendiente(p_id uuid) returns void
language sql
set search_path = public
as $$
  delete from postulaciones where id = p_id and estado = 'pendiente_archivo';
$$;

-- Borra las cargas abandonadas y los intentos viejos. Devuelve las claves de S3 por borrar.
create function public.limpiar_pendientes(p_horas integer) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  claves jsonb;
begin
  delete from intentos where creado_en < now() - interval '1 day';

  with borradas as (
    delete from postulaciones
    where estado = 'pendiente_archivo' and creado_en < now() - make_interval(hours => p_horas)
    returning archivo_key
  )
  select coalesce(jsonb_agg(archivo_key), '[]'::jsonb) into claves from borradas;

  return claves;
end;
$$;

-- Permisos. Supabase abre por defecto las tablas y funciones nuevas a los roles públicos.
alter table public.postulaciones enable row level security;
alter table public.representantes enable row level security;
alter table public.obras_texto enable row level security;
alter table public.contadores enable row level security;
alter table public.intentos enable row level security;

revoke all on
  public.postulaciones, public.representantes, public.obras_texto, public.contadores,
  public.intentos
from public, anon, authenticated;

revoke execute on function
  public.registrar_intento(text, text, integer, integer),
  public.iniciar_postulacion(jsonb, jsonb),
  public.buscar_para_confirmar(uuid, text),
  public.confirmar_postulacion(uuid, text, text, integer, integer, text, jsonb, real),
  public.descartar_pendiente(uuid),
  public.limpiar_pendientes(integer)
from public, anon, authenticated;

grant select, insert, update, delete on
  public.postulaciones, public.representantes, public.obras_texto, public.contadores,
  public.intentos
to service_role;

grant execute on function
  public.registrar_intento(text, text, integer, integer),
  public.iniciar_postulacion(jsonb, jsonb),
  public.buscar_para_confirmar(uuid, text),
  public.confirmar_postulacion(uuid, text, text, integer, integer, text, jsonb, real),
  public.descartar_pendiente(uuid),
  public.limpiar_pendientes(integer)
to service_role;
