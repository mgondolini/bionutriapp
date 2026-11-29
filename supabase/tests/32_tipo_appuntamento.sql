-- Tipo di appuntamento di una sessione: online predefinito, solo i due
-- valori ammessi, e il link Meet di una sessione in ambulatorio resta nei
-- dati ma non arriva al cliente.
begin;
select plan(6);
select tests.create_fixtures();

select tests.authenticate_as(tests.id('owner1'));
select public.create_client_journey(tests.id('c1'), null, 'first', 6::smallint,
  '2026-11-12', '2027-05-12', false, 'none',
  '[{"position":0,"type":"check","calculated_date":"2026-11-12"},
    {"position":1,"type":"check","calculated_date":"2026-12-18"}]'::jsonb);
update public.journey_sessions
   set meeting_url = 'https://meet.google.com/abc-defg-hij', meeting_source = 'manual'
 where client_id = tests.id('c1');

select results_eq(
  $$ select distinct appointment_type from public.journey_sessions where client_id = tests.id('c1') $$,
  $$ values ('online'::text) $$,
  'le sessioni nascono online'
);
select throws_ok(
  $$ update public.journey_sessions set appointment_type = 'telefono'
      where client_id = tests.id('c1') and position = 1 $$,
  '23514', null, 'solo online o in ambulatorio'
);
select lives_ok(
  $$ update public.journey_sessions set appointment_type = 'in_person'
      where client_id = tests.id('c1') and position = 1 $$,
  'lo staff sceglie in ambulatorio'
);
select is(
  (select meeting_url from public.journey_sessions
    where client_id = tests.id('c1') and position = 1),
  'https://meet.google.com/abc-defg-hij',
  'il link resta nei dati'
);

-- Cliente: il link solo per la sessione online
select tests.authenticate_as(tests.id('u1'));
select results_eq(
  $$ select seq, meeting_url from public.my_journey_sessions() order by seq $$,
  $$ values (0::smallint, 'https://meet.google.com/abc-defg-hij'::text),
            (1::smallint, null::text) $$,
  'il cliente non riceve il link di una sessione in ambulatorio'
);
select is(
  tests.affected_rows($$ update public.journey_sessions set appointment_type = 'online'
                          where client_id = tests.id('c1') $$),
  0,
  'il cliente non cambia il tipo di appuntamento'
);

select * from finish();
rollback;
