-- Correos automáticos. Ejecutar después de 0001_postulaciones.sql.

-- Un renglón por correo. Sin `enviado_en` ni `error`, quedó a medias: hay que reenviarlo.
-- No guarda la dirección: ya está en la postulación y se borra con ella.
create table public.correos_log (
  id bigint generated always as identity primary key,
  postulacion_id uuid not null references public.postulaciones (id) on delete cascade,
  tipo text not null check (tipo in ('confirmacion_participante', 'confirmacion_representante')),
  creado_en timestamptz not null default now(),
  enviado_en timestamptz,
  error text
);

create index correos_log_postulacion on public.correos_log (postulacion_id);

-- Aparta los correos de confirmación de una postulación recibida y entrega lo que hace falta
-- para escribirlos. Solo la primera llamada los aparta: repetir la confirmación no los duplica.
-- Devuelve null si la postulación no existe o todavía espera su archivo.
create function public.reservar_confirmacion(p_id uuid) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  fila postulaciones;
  tutor representantes;
  correos jsonb := '[]'::jsonb;
  nuevo bigint;
begin
  select * into fila from postulaciones
  where id = p_id and estado <> 'pendiente_archivo'
  for update;

  if not found then
    return null;
  end if;

  if exists (select 1 from correos_log where postulacion_id = p_id) then
    return jsonb_build_object(
      'correos', correos,
      'enviado', exists (
        select 1 from correos_log
        where postulacion_id = p_id
          and tipo = 'confirmacion_participante'
          and enviado_en is not null
      )
    );
  end if;

  insert into correos_log (postulacion_id, tipo) values (p_id, 'confirmacion_participante')
  returning id into nuevo;
  correos := correos || jsonb_build_object(
    'id', nuevo, 'tipo', 'confirmacion_participante', 'para', fila.correo, 'nombres', fila.nombres
  );

  select * into tutor from representantes where postulacion_id = p_id;
  if tutor.correo is not null then
    insert into correos_log (postulacion_id, tipo) values (p_id, 'confirmacion_representante')
    returning id into nuevo;
    correos := correos || jsonb_build_object(
      'id', nuevo, 'tipo', 'confirmacion_representante', 'para', tutor.correo,
      'nombres', tutor.nombres
    );
  end if;

  return jsonb_build_object(
    'correos', correos,
    'enviado', false,
    'obra', jsonb_build_object(
      'codigo', fila.codigo,
      'categoria', fila.categoria,
      'titulo', fila.titulo,
      'seudonimo', fila.seudonimo,
      'confirmado_en', fila.confirmado_en,
      'nombres', fila.nombres,
      'apellidos', fila.apellidos
    )
  );
end;
$$;

-- Anota cómo terminó el envío. `p_error` nulo significa que salió bien.
create function public.registrar_correo(p_correo bigint, p_error text) returns void
language sql
set search_path = public
as $$
  update correos_log
  set error = p_error, enviado_en = case when p_error is null then now() end
  where id = p_correo;
$$;

alter table public.correos_log enable row level security;

revoke all on public.correos_log from public, anon, authenticated;
revoke execute on function
  public.reservar_confirmacion(uuid),
  public.registrar_correo(bigint, text)
from public, anon, authenticated;

grant select, insert, update, delete on public.correos_log to service_role;
grant execute on function
  public.reservar_confirmacion(uuid),
  public.registrar_correo(bigint, text)
to service_role;
