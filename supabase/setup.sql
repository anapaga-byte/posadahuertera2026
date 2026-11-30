begin;

create schema posada_private;
revoke all on schema posada_private from public, anon, authenticated;

create table posada_private.participants (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  name text not null check (char_length(btrim(name)) between 1 and 60)
);

create table posada_private.organizers (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.posada_items (
  id text primary key,
  required integer not null check (required > 0)
);

insert into public.posada_items values
  ('botiquin', 1), ('ventiladores', 4), ('extensiones', 5),
  ('bolsas', 5), ('jergas', 3), ('escobas', 3),
  ('soga', 2), ('pinata', 2), ('velas', 4),
  ('ponche', 2), ('agua', 2), ('dulces', 6), ('frutas', 6),
  ('botanas', 3), ('postres', 3), ('plumones', 1), ('tijeras', 2);

create table public.posada_contributions (
  item_id text references public.posada_items(id),
  participant_id uuid references posada_private.participants(id),
  participant_name text not null,
  amount integer not null check (amount > 0 and (item_id <> 'frutas' or amount = 1)),
  primary key (item_id, participant_id)
);

alter table public.posada_items enable row level security;
alter table public.posada_contributions enable row level security;
revoke all on public.posada_items, public.posada_contributions from public, anon, authenticated;
grant select on public.posada_items, public.posada_contributions to anon, authenticated;
create policy "Ver catálogo" on public.posada_items for select using (true);
create policy "Ver aportaciones" on public.posada_contributions for select using (true);
alter publication supabase_realtime add table public.posada_contributions;

create function posada_private.save_amount(p_item text, p_participant uuid, p_name text, p_amount integer)
returns void language plpgsql set search_path = '' as $$
declare
  capacity integer;
  taken bigint;
begin
  -- Serialize writes for the same item before counting available units.
  select required into capacity from public.posada_items
    where id = p_item for update;
  if not found or p_amount is null or p_amount < 0 or (p_item = 'frutas' and p_amount > 1) then
    raise exception 'Artículo o cantidad no válida.';
  end if;

  if p_amount = 0 then
    delete from public.posada_contributions
      where item_id = p_item and participant_id = p_participant;
    return;
  end if;

  select coalesce(sum(amount), 0) into taken from public.posada_contributions
    where item_id = p_item and participant_id <> p_participant;
  if p_amount > capacity - taken then
    raise exception 'La cantidad supera lo disponible. Revisa cuántas unidades quedan.';
  end if;

  insert into public.posada_contributions values (p_item, p_participant, p_name, p_amount)
  on conflict (item_id, participant_id) do update set amount = excluded.amount;
end;
$$;

create function public.posada_identify(p_token uuid, p_name text default null)
returns table (id uuid, name text) language plpgsql security definer set search_path = '' as $$
begin
  if p_name is not null then
    insert into posada_private.participants (token_hash, name) values (sha256(uuid_send(p_token)), btrim(p_name))
      on conflict (token_hash) do nothing;
  end if;
  return query select person.id, person.name from posada_private.participants person where token_hash = sha256(uuid_send(p_token));
end;
$$;

create function public.posada_save(p_token uuid, p_item text, p_amount integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  person posada_private.participants;
begin
  select * into person from posada_private.participants where token_hash = sha256(uuid_send(p_token)) for update;
  if not found then
    raise exception 'No se pudo identificar este dispositivo.';
  end if;
  perform posada_private.save_amount(p_item, person.id, person.name, p_amount);
end;
$$;

create function public.posada_is_organizer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from posada_private.organizers where user_id = auth.uid());
$$;

create function public.posada_correct(p_participant uuid, p_item text, p_amount integer, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  person posada_private.participants;
begin
  if not public.posada_is_organizer() then
    raise exception 'Acceso restringido a la organización.';
  end if;
  select * into person from posada_private.participants where id = p_participant for update;
  if not found or p_name is null or char_length(btrim(p_name)) not between 1 and 60 then
    raise exception 'Participante o nombre no válido.';
  end if;
  perform posada_private.save_amount(p_item, person.id, person.name, p_amount);
  if person.name <> btrim(p_name) then
    update posada_private.participants set name = btrim(p_name) where id = person.id;
    update public.posada_contributions set participant_name = btrim(p_name)
      where participant_id = person.id;
  end if;
end;
$$;

revoke all on function posada_private.save_amount(text, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.posada_identify(uuid, text), public.posada_save(uuid, text, integer),
  public.posada_is_organizer(), public.posada_correct(uuid, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.posada_identify(uuid, text), public.posada_save(uuid, text, integer)
  to anon, authenticated;
grant execute on function public.posada_is_organizer(), public.posada_correct(uuid, text, integer, text)
  to authenticated;

commit;
