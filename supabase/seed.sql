-- =====================================================================
-- Seed di sviluppo – SOLO database locale, dati interamente fittizi.
-- Password di tutti gli utenti: password123
--
-- Studio Verde (studio-verde)        Studio Blu (studio-blu)
--   titolare: titolare.verde@…         titolare: titolare.blu@…
--   Anna    attivo / in percorso       Sara   da invitare / in pausa
--   Marco   attivo / onboarding        Paolo  disattivato / concluso
--           (senza email: login con 333 000 0002)
--   Giulia  invito inviato / in percorso
--   Luca    invito scaduto / onboarding
-- =====================================================================

-- Utenti di autenticazione (login con password). I clienti hanno anche il
-- cellulare come identificativo (login con cellulare, fase 4): in auth.users
-- il numero si salva senza "+". Marco non ha email: entra solo con il cellulare.
create function pg_temp.create_user(p_id uuid, p_email text, p_phone text default null) returns void
language sql as $$
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, phone, phone_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('password123', extensions.gen_salt('bf')),
    case when p_email is not null then now() end,
    ltrim(p_phone, '+'), case when p_phone is not null then now() end,
    jsonb_build_object(
      'provider', case when p_email is not null then 'email' else 'phone' end,
      'providers', to_jsonb(array_remove(array[
        case when p_email is not null then 'email' end,
        case when p_phone is not null then 'phone' end], null))),
    '{}', now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), p_id, p_id::text,
         jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
         'email', now(), now(), now()
   where p_email is not null
  union all
  select gen_random_uuid(), p_id, p_id::text,
         jsonb_build_object('sub', p_id::text, 'phone', ltrim(p_phone, '+'), 'phone_verified', true),
         'phone', now(), now(), now()
   where p_phone is not null;
$$;

select pg_temp.create_user('aaaaaaaa-0000-4000-8000-000000000001', 'titolare.verde@example.test');
select pg_temp.create_user('bbbbbbbb-0000-4000-8000-000000000001', 'titolare.blu@example.test');
select pg_temp.create_user('aaaaaaaa-0000-4000-8000-0000000000c1', 'anna.rossi@example.test', '+393331234567');
select pg_temp.create_user('aaaaaaaa-0000-4000-8000-0000000000c2', null,                       '+393330000002');
select pg_temp.create_user('bbbbbbbb-0000-4000-8000-0000000000c2', 'paolo.viola@example.test', '+393330000006');

-- Studi (le 9 misure predefinite vengono create dal trigger)
insert into public.studios (id, name, slug, primary_color, contact_email) values
  ('aaaaaaaa-1111-4000-8000-000000000000', 'Studio Verde Nutrizione', 'studio-verde', '#1F7A5C', 'info@studio-verde.example.test'),
  ('bbbbbbbb-1111-4000-8000-000000000000', 'Studio Blu Benessere',    'studio-blu',   '#1F4E80', 'info@studio-blu.example.test');

-- Titolare del trattamento nell'informativa (dati inventati)
update public.studios
   set app_name = 'Percorso Verde',
       privacy_holder = 'dott.ssa Elena Verdi',
       privacy_qualification = 'biologa nutrizionista iscritta all''Albo dei Biologi n. 00000',
       vat_number = '00000000000',
       legal_address = 'Via degli Esempi 1, 00100 Roma (RM)'
 where id = 'aaaaaaaa-1111-4000-8000-000000000000';

insert into public.studio_members (studio_id, user_id, role, title, first_name, last_name) values
  ('aaaaaaaa-1111-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000001', 'owner', 'Dott.ssa', 'Elena', 'Verdi'),
  ('bbbbbbbb-1111-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000001', 'owner', 'Dott.', 'Franco', 'Blu');

-- Clienti (cellulari nel formato di input: il trigger li normalizza in E.164)
insert into public.clients (id, studio_id, first_name, last_name, phone, email, origin) values
  ('aaaaaaaa-2222-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000000', 'Anna',   'Rossi',   '333 123 4567', 'Anna.Rossi@Example.test', 'imported'),
  ('aaaaaaaa-2222-4000-8000-000000000002', 'aaaaaaaa-1111-4000-8000-000000000000', 'Marco',  null,      '+39 333 000 0002', null,                    'new'),
  ('aaaaaaaa-2222-4000-8000-000000000003', 'aaaaaaaa-1111-4000-8000-000000000000', 'Giulia', 'Verdi',   '0039 333 000 0003', 'giulia.verdi@example.test', 'imported'),
  ('aaaaaaaa-2222-4000-8000-000000000004', 'aaaaaaaa-1111-4000-8000-000000000000', 'Luca',   null,      '333-000-0004', null,                        'new'),
  ('bbbbbbbb-2222-4000-8000-000000000001', 'bbbbbbbb-1111-4000-8000-000000000000', 'Sara',   'Gialli',  '333 000 0005', 'sara.gialli@example.test',  'imported'),
  ('bbbbbbbb-2222-4000-8000-000000000002', 'bbbbbbbb-1111-4000-8000-000000000000', 'Paolo',  'Viola',   '333 000 0006', 'paolo.viola@example.test',  'imported');

-- Inviti (token_hash = SHA-256 di un token fittizio)
insert into public.client_invites (client_id, token_hash, sent_at) values
  ('aaaaaaaa-2222-4000-8000-000000000001', encode(extensions.digest('seed-token-anna',   'sha256'), 'hex'), now()),
  ('aaaaaaaa-2222-4000-8000-000000000002', encode(extensions.digest('seed-token-marco',  'sha256'), 'hex'), now()),
  ('aaaaaaaa-2222-4000-8000-000000000003', encode(extensions.digest('seed-token-giulia', 'sha256'), 'hex'), now()),
  ('aaaaaaaa-2222-4000-8000-000000000004', encode(extensions.digest('seed-token-luca',   'sha256'), 'hex'), now() - interval '20 days'),
  ('bbbbbbbb-2222-4000-8000-000000000002', encode(extensions.digest('seed-token-paolo',  'sha256'), 'hex'), now());

-- L'invito di Luca è scaduto
update public.client_invites
   set created_at = now() - interval '20 days', expires_at = now() - interval '6 days'
 where client_id = 'aaaaaaaa-2222-4000-8000-000000000004';

-- Attivazioni (Anna, Marco, Paolo)
select public.activate_client(encode(extensions.digest('seed-token-anna',  'sha256'), 'hex'), 'aaaaaaaa-0000-4000-8000-0000000000c1');
select public.activate_client(encode(extensions.digest('seed-token-marco', 'sha256'), 'hex'), 'aaaaaaaa-0000-4000-8000-0000000000c2');
select public.activate_client(encode(extensions.digest('seed-token-paolo', 'sha256'), 'hex'), 'bbbbbbbb-0000-4000-8000-0000000000c2');

-- Cambi di fase e di stato (registrati nello storico dal trigger)
update public.clients set journey_stage = 'paused'    where id = 'bbbbbbbb-2222-4000-8000-000000000001';
update public.clients set journey_stage = 'completed' where id = 'bbbbbbbb-2222-4000-8000-000000000002';
update public.clients set account_status = 'disabled' where id = 'bbbbbbbb-2222-4000-8000-000000000002';
-- Come fa l'app alla disattivazione: utente bloccato in Supabase Auth (ban)
update auth.users set banned_until = now() + interval '100 years' where id = 'bbbbbbbb-0000-4000-8000-0000000000c2';
update public.clients set birth_date = '1991-03-12'    where id = 'aaaaaaaa-2222-4000-8000-000000000001';
-- Altezza: Anna l'ha indicata all'attivazione; Marco (attivato prima) no
update public.clients set height_cm = 168             where id = 'aaaaaaaa-2222-4000-8000-000000000001';

-- File (solo metadati: i PDF di prova si caricano con `pnpm seed:files`).
-- Il file di Marco resta invisibile a lui finché è in Onboarding (C-09).
insert into public.client_files (client_id, category, title, storage_path, size_bytes, valid_from, note, first_read_at) values
  ('aaaaaaaa-2222-4000-8000-000000000002', 'diet', 'Piano alimentare di partenza',
   'aaaaaaaa-1111-4000-8000-000000000000/aaaaaaaa-2222-4000-8000-000000000002/3f0e8a52-0d8b-4c47-9a35-1b7f3e1d0005.pdf',
   204800, current_date, null, null),
  ('aaaaaaaa-2222-4000-8000-000000000001', 'diet', 'Piano alimentare settembre',
   'aaaaaaaa-1111-4000-8000-000000000000/aaaaaaaa-2222-4000-8000-000000000001/3f0e8a52-0d8b-4c47-9a35-1b7f3e1d0001.pdf',
   245760, current_date - 45, null, now() - interval '40 days'),
  ('aaaaaaaa-2222-4000-8000-000000000001', 'diet', 'Piano alimentare ottobre',
   'aaaaaaaa-1111-4000-8000-000000000000/aaaaaaaa-2222-4000-8000-000000000001/3f0e8a52-0d8b-4c47-9a35-1b7f3e1d0002.pdf',
   262144, current_date - 5, 'Ricordati di bere almeno 2 litri d''acqua al giorno.', null),
  ('aaaaaaaa-2222-4000-8000-000000000001', 'workout', 'Scheda forza principianti',
   'aaaaaaaa-1111-4000-8000-000000000000/aaaaaaaa-2222-4000-8000-000000000001/3f0e8a52-0d8b-4c47-9a35-1b7f3e1d0003.pdf',
   131072, current_date - 20, null, null),
  ('bbbbbbbb-2222-4000-8000-000000000002', 'report', 'Report finale',
   'bbbbbbbb-1111-4000-8000-000000000000/bbbbbbbb-2222-4000-8000-000000000002/3f0e8a52-0d8b-4c47-9a35-1b7f3e1d0004.pdf',
   98304, current_date - 60, null, now() - interval '55 days');
-- Caricati il giorno da cui valgono (alle 9 a Roma), così ordine e "ultimo file" sono realistici.
update public.client_files
   set uploaded_at = (valid_from + time '09:00') at time zone 'Europe/Rome';

-- Obiettivo personale di Anna: 2,5 L di acqua
insert into public.client_metric_goals (client_id, metric_id, goal_value)
select 'aaaaaaaa-2222-4000-8000-000000000001', id, 2.5
  from public.metrics
 where studio_id = 'aaaaaaaa-1111-4000-8000-000000000000' and key = 'water';

-- Registrazioni di tracking di Anna. Autore (fase 10): le circonferenze di
-- 4 giorni fa le ha prese il nutrizionista in visita ("Inserita dal
-- nutrizionista"); un allenamento di Anna è stato corretto dallo staff
-- ("Modificata dal nutrizionista"). Senza sessione il trigger tiene i ruoli inviati.
insert into public.tracking_entries
  (client_id, metric_id, value, recorded_on, note, created_by_role, updated_by_role)
select 'aaaaaaaa-2222-4000-8000-000000000001', m.id, v.value, current_date - v.days_ago, v.note,
       v.created_by_role, v.updated_by_role
  from (values
    ('circ_waist',  82.5, 35, null, 'client', 'client'),
    ('circ_waist',  80.0,  4, null, 'staff', 'staff'),
    ('circ_glutes', 98.0, 35, null, 'client', 'client'),
    ('circ_glutes', 97.0,  4, null, 'staff', 'staff'),
    -- Braccio: ultima rilevazione oltre 30 giorni fa → "In ritardo"
    ('circ_right_arm', 29.0, 40, null, 'client', 'client'),
    -- Ombelicale e gamba mai registrate → "Da registrare"
    ('workouts',     7,    6, 'Gambe, buona energia', 'client', 'client'),
    ('workouts',     8,    3, null, 'client', 'staff'),
    ('workouts',     6,    1, 'Stanca dopo il lavoro', 'client', 'client')
  ) as v(key, value, days_ago, note, created_by_role, updated_by_role)
  join public.metrics m
    on m.studio_id = 'aaaaaaaa-1111-4000-8000-000000000000' and m.key = v.key;

-- Abitudini di Anna negli ultimi 13 giorni (oggi escluso: il check-in parte
-- vuoto), con qualche giorno saltato: c'è sempre una settimana precedente
-- da confrontare, qualunque sia il giorno della settimana.
insert into public.tracking_entries (client_id, metric_id, value, recorded_on)
select 'aaaaaaaa-2222-4000-8000-000000000001', m.id,
       1 + (d * 7 + m.sort_order / 10) % 5, current_date - d
  from generate_series(1, 13) as d
  join public.metrics m
    on m.studio_id = 'aaaaaaaa-1111-4000-8000-000000000000'
   and m.key in ('steps', 'sleep', 'water')
 where (d + m.sort_order / 10) % 4 <> 0;

-- Una circonferenza per Paolo (percorso concluso, dati in sola lettura)
insert into public.tracking_entries (client_id, metric_id, value, recorded_on)
select 'bbbbbbbb-2222-4000-8000-000000000002', id, 90.0, current_date - 70
  from public.metrics
 where studio_id = 'bbbbbbbb-1111-4000-8000-000000000000' and key = 'circ_waist';

-- Libreria video (mockup v4). Cartelle nell'ordine di inserimento; i video
-- entrano in cima alla cartella, quindi l'ultimo inserito è il primo.
-- Benvenuto è visibile anche in Onboarding (Marco la vede nella home).
insert into public.video_folders (id, studio_id, parent_id, name, description, visible_in_onboarding) values
  ('aaaaaaaa-7777-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000000', null,
   'Benvenuto nel percorso', 'Come funziona il percorso e cosa aspettarti dalle prime settimane.', true),
  ('aaaaaaaa-7777-4000-8000-000000000002', 'aaaaaaaa-1111-4000-8000-000000000000', null,
   'Ricette veloci', 'Piatti pronti in meno di 15 minuti, in linea con il tuo piano.', false),
  ('aaaaaaaa-7777-4000-8000-000000000003', 'aaaaaaaa-1111-4000-8000-000000000000', null,
   'Allenamento a casa', null, false),
  ('aaaaaaaa-7777-4000-8000-000000000004', 'aaaaaaaa-1111-4000-8000-000000000000',
   'aaaaaaaa-7777-4000-8000-000000000002', 'Colazioni', null, false);

insert into public.videos (id, studio_id, folder_id, youtube_id, title, created_at, unavailable_at) values
  ('aaaaaaaa-8888-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000000',
   'aaaaaaaa-7777-4000-8000-000000000001', 'Seedvideo01', 'Come funziona il percorso', now() - interval '60 days', null),
  ('aaaaaaaa-8888-4000-8000-000000000002', 'aaaaaaaa-1111-4000-8000-000000000000',
   'aaaaaaaa-7777-4000-8000-000000000002', 'Seedvideo02', 'Meal prep della domenica', now() - interval '40 days', null),
  ('aaaaaaaa-8888-4000-8000-000000000003', 'aaaaaaaa-1111-4000-8000-000000000000',
   'aaaaaaaa-7777-4000-8000-000000000002', 'Seedvideo03', 'Snack da portare in borsa', now() - interval '30 days', now() - interval '2 days'),
  ('aaaaaaaa-8888-4000-8000-000000000004', 'aaaaaaaa-1111-4000-8000-000000000000',
   'aaaaaaaa-7777-4000-8000-000000000002', 'Seedvideo04', 'Pranzo da ufficio: la schiscetta bilanciata', now() - interval '5 days', null),
  ('aaaaaaaa-8888-4000-8000-000000000005', 'aaaaaaaa-1111-4000-8000-000000000000',
   'aaaaaaaa-7777-4000-8000-000000000004', 'Seedvideo05', 'Colazione proteica in 5 minuti', now() - interval '1 day', null),
  ('aaaaaaaa-8888-4000-8000-000000000006', 'aaaaaaaa-1111-4000-8000-000000000000',
   'aaaaaaaa-7777-4000-8000-000000000003', 'Seedvideo06', 'Mobilità per la schiena in 10 minuti', now() - interval '20 days', null);

-- Nota formattata (grassetto, elenco, link) sotto la colazione proteica
update public.videos
   set note_text = E'Se non hai lo yogurt greco va benissimo lo skyr: stesse proteine.\nPer una porzione:\n- 170 g di skyr bianco\n- 30 g di fiocchi d''avena\nApprofondisci qui: linee guida CREA',
       note_doc = '{"type":"doc","content":[
         {"type":"paragraph","content":[{"type":"text","text":"Se non hai lo yogurt greco","marks":[{"type":"bold"}]},{"type":"text","text":" va benissimo lo skyr: "},{"type":"text","text":"stesse proteine","marks":[{"type":"highlight"}]},{"type":"text","text":"."}]},
         {"type":"paragraph","content":[{"type":"text","text":"Per una porzione:"}]},
         {"type":"bulletList","content":[
           {"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"170 g di skyr bianco"}]}]},
           {"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"30 g di fiocchi d’avena"}]}]}]},
         {"type":"paragraph","content":[{"type":"text","text":"Approfondisci qui: "},{"type":"text","text":"linee guida CREA","marks":[{"type":"link","attrs":{"href":"https://www.crea.gov.it/"}}]}]}
       ]}'::jsonb
 where id = 'aaaaaaaa-8888-4000-8000-000000000005';

-- Anna ha già aperto il video di benvenuto e il meal prep
insert into public.video_views (video_id, client_id, studio_id) values
  ('aaaaaaaa-8888-4000-8000-000000000001', 'aaaaaaaa-2222-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000000'),
  ('aaaaaaaa-8888-4000-8000-000000000002', 'aaaaaaaa-2222-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000000');
