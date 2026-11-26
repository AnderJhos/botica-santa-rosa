-- ════════════════════════════════════════════════════════════════════
--  Botica Santa Rosa · Esquema de base de datos (Supabase / PostgreSQL)
--  Ejecutar completo en: Supabase → SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════════

-- ── Tablas ──────────────────────────────────────────────────────────
create table if not exists public.productos (
  id               text primary key,
  nombre           text not null check (char_length(nombre) >= 3),
  principio        text not null default '',
  presentacion     text not null default '',
  laboratorio      text not null default '',
  categoria        text not null,
  forma            text not null default 'tableta',
  precio           numeric(10,2) not null check (precio > 0),
  stock            integer not null default 0 check (stock >= 0),
  stock_minimo     integer not null default 5 check (stock_minimo >= 0),
  requiere_receta  boolean not null default false,
  lote             text not null,
  vencimiento      date not null,
  tono             integer not null default 240,
  descripcion      text not null default '',
  activo           boolean not null default true,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);

create table if not exists public.perfiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nombre     text not null default '',
  email      text,
  telefono   text not null default '',
  creado_en  timestamptz not null default now()
);

create table if not exists public.admins (
  uid uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.reservas (
  id         uuid primary key default gen_random_uuid(),
  codigo     text not null unique,
  uid        uuid not null references auth.users(id) on delete cascade,
  cliente    jsonb not null,
  items      jsonb not null,
  total      numeric(10,2) not null,
  receta     jsonb,
  nota       text not null default '',
  estado     text not null default 'pendiente'
             check (estado in ('pendiente','preparando','lista','entregada','cancelada','vencida')),
  historial  jsonb not null default '[]'::jsonb,
  creado_en  timestamptz not null default now(),
  expira_en  timestamptz not null default now() + interval '48 hours'
);
create index if not exists reservas_uid_idx on public.reservas(uid);
create index if not exists reservas_estado_idx on public.reservas(estado);

create table if not exists public.pastillero (
  id          uuid primary key default gen_random_uuid(),
  uid         uuid not null references auth.users(id) on delete cascade,
  medicamento text not null,
  dosis       text not null default '1 unidad',
  horas       text[] not null,
  dias        integer not null check (dias between 1 and 365),
  inicio      date not null default current_date,
  tomas       jsonb not null default '{}'::jsonb,
  creado_en   timestamptz not null default now()
);
create index if not exists pastillero_uid_idx on public.pastillero(uid);

-- ── Rol administrador ───────────────────────────────────────────────
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where uid = auth.uid());
$$;

-- ── Perfil automático al registrarse ────────────────────────────────
create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, email, nombre)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.nuevo_usuario();

-- ── Reserva atómica: valida reglas de negocio y descuenta stock ─────
create or replace function public.crear_reserva(p_items jsonb, p_cliente jsonb, p_receta jsonb, p_nota text)
returns public.reservas
language plpgsql security definer set search_path = public as $$
declare
  v_item jsonb; v_prod productos; v_cant int; v_total numeric := 0; v_lineas jsonb := '[]'::jsonb;
  v_rx boolean := false; v_codigo text; v_res reservas; v_abc text := 'ACDEFGHJKMNPRTUVWXY34679';
begin
  if auth.uid() is null then raise exception 'Debes ingresar para reservar.'; end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then raise exception 'Tu bolsa está vacía.'; end if;
  if jsonb_array_length(p_items) > 20 then raise exception 'Máximo 20 productos distintos por reserva.'; end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_prod from productos where id = v_item->>'id' for update;   -- bloquea la fila
    if not found then raise exception 'Un producto ya no está en el catálogo.'; end if;
    v_cant := (v_item->>'cantidad')::int;
    if v_cant < 1 or v_cant > 5 then raise exception 'Máximo 5 unidades de “%”.', v_prod.nombre; end if;
    if not v_prod.activo or v_prod.vencimiento < current_date then raise exception '“%” no está disponible.', v_prod.nombre; end if;
    if v_prod.stock < v_cant then raise exception 'Solo quedan % de “%”.', v_prod.stock, v_prod.nombre; end if;
    if v_prod.requiere_receta then
      v_rx := true;
      if coalesce(p_receta->>'medico', '') = '' or coalesce(p_receta->>'cmp', '') !~ '^\d{4,6}$' then
        raise exception '“%” necesita los datos de tu receta (médico y CMP).', v_prod.nombre;
      end if;
    end if;
    update productos set stock = stock - v_cant, actualizado_en = now() where id = v_prod.id;
    v_total := v_total + v_prod.precio * v_cant;
    v_lineas := v_lineas || jsonb_build_object('id', v_prod.id, 'nombre', v_prod.nombre, 'presentacion', v_prod.presentacion,
                 'precio', v_prod.precio, 'cantidad', v_cant, 'requiereReceta', v_prod.requiere_receta);
  end loop;

  loop
    v_codigo := 'SR-' || (select string_agg(substr(v_abc, 1 + floor(random() * length(v_abc))::int, 1), '') from generate_series(1, 4));
    exit when not exists (select 1 from reservas where codigo = v_codigo);
  end loop;

  insert into reservas (codigo, uid, cliente, items, total, receta, nota, historial)
  values (v_codigo, auth.uid(), p_cliente, v_lineas, round(v_total, 2), case when v_rx then p_receta else null end,
          coalesce(p_nota, ''), jsonb_build_array(jsonb_build_object('estado', 'pendiente', 'en', (extract(epoch from now()) * 1000)::bigint)))
  returning * into v_res;
  return v_res;
end; $$;

-- ── Cambio de estado: devuelve stock al cancelar o vencer ───────────
create or replace function public.cambiar_estado_reserva(p_id uuid, p_estado text)
returns void language plpgsql security definer set search_path = public as $$
declare v_res reservas; v_item jsonb;
begin
  select * into v_res from reservas where id = p_id for update;
  if not found then raise exception 'Reserva no encontrada.'; end if;
  if not public.es_admin() then
    if v_res.uid <> auth.uid() or v_res.estado <> 'pendiente' or p_estado <> 'cancelada' then
      raise exception 'Solo puedes cancelar tus reservas pendientes.';
    end if;
  end if;
  if p_estado in ('cancelada', 'vencida') and v_res.estado not in ('cancelada', 'vencida', 'entregada') then
    for v_item in select * from jsonb_array_elements(v_res.items) loop
      update productos set stock = stock + (v_item->>'cantidad')::int where id = v_item->>'id';
    end loop;
  end if;
  update reservas set estado = p_estado,
    historial = historial || jsonb_build_array(jsonb_build_object('estado', p_estado, 'en', (extract(epoch from now()) * 1000)::bigint))
  where id = p_id;
end; $$;

grant execute on function public.crear_reserva(jsonb, jsonb, jsonb, text) to authenticated;
grant execute on function public.cambiar_estado_reserva(uuid, text) to authenticated;

-- ── Seguridad a nivel de fila (RLS) ─────────────────────────────────
alter table public.productos  enable row level security;
alter table public.perfiles   enable row level security;
alter table public.admins     enable row level security;
alter table public.reservas   enable row level security;
alter table public.pastillero enable row level security;

drop policy if exists "productos: lectura pública" on public.productos;
create policy "productos: lectura pública" on public.productos for select using (true);
drop policy if exists "productos: admin escribe" on public.productos;
create policy "productos: admin escribe" on public.productos for all using (public.es_admin()) with check (public.es_admin());

drop policy if exists "perfiles: dueño" on public.perfiles;
create policy "perfiles: dueño" on public.perfiles for all using (id = auth.uid() or public.es_admin()) with check (id = auth.uid());

drop policy if exists "admins: ver el propio" on public.admins;
create policy "admins: ver el propio" on public.admins for select using (uid = auth.uid());

-- Las reservas se crean y cambian SOLO por las funciones de arriba; aquí solo lectura.
drop policy if exists "reservas: dueño o admin leen" on public.reservas;
create policy "reservas: dueño o admin leen" on public.reservas for select using (uid = auth.uid() or public.es_admin());

drop policy if exists "pastillero: dueño" on public.pastillero;
create policy "pastillero: dueño" on public.pastillero for all using (uid = auth.uid()) with check (uid = auth.uid());

-- ── Tiempo real ─────────────────────────────────────────────────────
do $$ begin
  alter publication supabase_realtime add table public.productos, public.reservas, public.pastillero;
exception when duplicate_object then null; end $$;

-- ── Catálogo inicial ────────────────────────────────────────────────
insert into public.productos (id, nombre, principio, presentacion, laboratorio, categoria, forma, precio, stock, stock_minimo, requiere_receta, lote, vencimiento, tono, descripcion) values
('paracetamol-500', 'Paracetamol 500 mg', 'Paracetamol', 'Caja x 100 tabletas', 'Portugal', 'dolor', 'tableta', 0.2, 340, 60, false, 'LPAR481', '2028-03-31', 240, 'Analgésico y antipirético para dolor leve a moderado y fiebre.'),
('ibuprofeno-400', 'Ibuprofeno 400 mg', 'Ibuprofeno', 'Blíster x 10 tabletas', 'Medifarma', 'dolor', 'tableta', 3.5, 85, 20, false, 'LIBU696', '2027-11-30', 20, 'Antiinflamatorio no esteroideo. Tomar con alimentos.'),
('naproxeno-550', 'Naproxeno sódico 550 mg', 'Naproxeno', 'Blíster x 10 tabletas', 'Genfar', 'dolor', 'tableta', 6, 14, 15, false, 'LNAP199', '2027-06-30', 300, 'Alivio del dolor muscular, articular y menstrual.'),
('panadol-forte', 'Panadol Forte', 'Paracetamol 500 mg', 'Caja x 10 tabletas', 'Haleon', 'dolor', 'tableta', 7.9, 48, 12, false, 'LPAN437', '2028-01-31', 200, 'Paracetamol de acción rápida para dolor de cabeza.'),
('antigripal-noche', 'Antigripal Noche', 'Paracetamol + Clorfenamina', 'Caja x 12 sobres', 'Farmindustria', 'respiratorio', 'sobre', 14.5, 32, 10, false, 'LANT325', '2027-04-30', 270, 'Alivia los síntomas de la gripe y ayuda a descansar.'),
('ambroxol-jarabe', 'Ambroxol 30 mg/5 mL', 'Ambroxol', 'Frasco x 120 mL', 'Teva', 'respiratorio', 'jarabe', 9.8, 27, 8, false, 'LAMB290', '2027-02-28', 50, 'Mucolítico para tos con flema.'),
('loratadina-10', 'Loratadina 10 mg', 'Loratadina', 'Blíster x 10 tabletas', 'Portugal', 'respiratorio', 'tableta', 2.5, 120, 25, false, 'LLOR941', '2028-08-31', 170, 'Antihistamínico para rinitis y alergias, no da sueño.'),
('salbutamol-inh', 'Salbutamol inhalador', 'Salbutamol 100 mcg', 'Inhalador x 200 dosis', 'GSK', 'respiratorio', 'unidad', 24, 6, 5, true, 'LSAL143', '2027-09-30', 230, 'Broncodilatador de rescate. Requiere receta médica.'),
('amoxicilina-500', 'Amoxicilina 500 mg', 'Amoxicilina', 'Blíster x 10 cápsulas', 'AC Farma', 'respiratorio', 'cápsula', 8, 64, 20, true, 'LAMO549', '2027-05-31', 10, 'Antibiótico. Se dispensa solo con receta médica.'),
('omeprazol-20', 'Omeprazol 20 mg', 'Omeprazol', 'Blíster x 10 cápsulas', 'Medifarma', 'digestivo', 'cápsula', 3, 150, 30, false, 'LOME151', '2028-02-29', 320, 'Protector gástrico para acidez y gastritis.'),
('sales-rehidratacion', 'Sales de rehidratación', 'Electrolitos orales', 'Caja x 10 sobres', 'Hersil', 'digestivo', 'sobre', 12, 22, 10, false, 'LSAL255', '2027-12-31', 90, 'Repone líquidos y sales en diarreas y deshidratación.'),
('simeticona-gotas', 'Simeticona gotas', 'Simeticona 80 mg/mL', 'Frasco x 15 mL', 'Abeefe', 'digestivo', 'gotas', 11.5, 3, 6, false, 'LSIM122', '2027-01-31', 140, 'Alivia gases y cólicos.'),
('vitamina-c-1g', 'Vitamina C 1 g', 'Ácido ascórbico', 'Tubo x 10 efervescentes', 'Bayer', 'vitaminas', 'tableta', 16.9, 40, 10, false, 'LVIT381', '2027-10-31', 60, 'Refuerza las defensas. Sabor naranja.'),
('complejo-b', 'Complejo B', 'Vitaminas B1, B6, B12', 'Frasco x 30 tabletas', 'Lansier', 'vitaminas', 'tableta', 19.5, 18, 6, false, 'LCOM227', '2026-12-31', 0, 'Apoyo al sistema nervioso y energía.'),
('sulfato-ferroso', 'Sulfato ferroso jarabe', 'Hierro', 'Frasco x 180 mL', 'Induquímica', 'vitaminas', 'jarabe', 8.5, 25, 8, false, 'LSUL276', '2027-07-31', 15, 'Prevención y tratamiento de anemia.'),
('metformina-850', 'Metformina 850 mg', 'Metformina', 'Blíster x 10 tabletas', 'Portugal', 'cronicos', 'tableta', 2.8, 210, 40, true, 'LMET571', '2028-04-30', 250, 'Control de glucosa en diabetes tipo 2. Con receta.'),
('losartan-50', 'Losartán 50 mg', 'Losartán potásico', 'Blíster x 10 tabletas', 'Genfar', 'cronicos', 'tableta', 3.2, 180, 40, true, 'LLOS361', '2028-06-30', 280, 'Control de presión arterial. Con receta.'),
('atorvastatina-20', 'Atorvastatina 20 mg', 'Atorvastatina', 'Blíster x 10 tabletas', 'Teva', 'cronicos', 'tableta', 7.5, 38, 15, true, 'LATO367', '2027-08-31', 185, 'Reduce el colesterol. Con receta.'),
('paracetamol-gotas', 'Paracetamol pediátrico', 'Paracetamol 100 mg/mL', 'Frasco gotero x 15 mL', 'Portugal', 'bebes', 'gotas', 6.5, 30, 10, false, 'LPAR311', '2027-03-31', 330, 'Para fiebre y dolor en bebés. Dosificar por peso.'),
('crema-panal', 'Crema antipañalitis', 'Óxido de zinc', 'Tubo x 60 g', 'Hipoglós', 'bebes', 'crema', 18, 16, 6, false, 'LCRE213', '2028-01-31', 80, 'Protege y alivia la piel del bebé.'),
('suero-fisiologico', 'Suero fisiológico', 'Cloruro de sodio 0.9 %', 'Frasco x 1 L', 'B. Braun', 'botiquin', 'unidad', 5.5, 44, 12, false, 'LSUE409', '2028-09-30', 210, 'Para limpieza de heridas y lavados nasales.'),
('alcohol-70', 'Alcohol 70°', 'Alcohol etílico', 'Frasco x 1 L', 'Alkofarma', 'botiquin', 'unidad', 9.9, 60, 15, false, 'LALC521', '2029-01-31', 190, 'Antiséptico de uso externo.'),
('gasas-esteriles', 'Gasas estériles 10x10', 'Algodón', 'Sobre x 10 unidades', 'Cofarma', 'botiquin', 'unidad', 4.5, 9, 10, false, 'LGAS164', '2029-05-31', 100, 'Para curaciones y cubrir heridas.'),
('bloqueador-50', 'Bloqueador solar FPS 50', 'Filtro UVA/UVB', 'Tubo x 120 g', 'Eucerin', 'cuidado', 'crema', 69.9, 12, 4, false, 'LBLO185', '2027-12-31', 45, 'Protección alta. Indispensable en la sierra.'),
('balsamo-labial', 'Bálsamo labial', 'Manteca de cacao', 'Barra x 4 g', 'Carmex', 'cuidado', 'unidad', 12.5, 28, 8, false, 'LBAL297', '2028-03-31', 350, 'Repara labios resecos por el frío y el sol.')
on conflict (id) do nothing;

-- ── Hacer administrador al químico (ejecutar DESPUÉS de que se registre en la web) ──
-- insert into public.admins (uid) select id from auth.users where email = 'CORREO_DEL_QUIMICO@gmail.com';
