-- =====================================================================
-- Percorso: tipo di appuntamento di una sessione (pannello del check, A17)
--
--   * journey_sessions.appointment_type: 'online' (videochiamata Meet,
--     predefinito, anche per le sessioni esistenti) o 'in_person' (in
--     ambulatorio). Lo scrive lo staff con gli altri dettagli della sessione.
--   * Un link Meet già salvato resta nella sessione anche se diventa in
--     ambulatorio, ma il cliente non lo riceve: my_journey_sessions() lo
--     restituisce solo per le sessioni online (stessa firma di prima).
-- =====================================================================

alter table public.journey_sessions
  add column appointment_type text not null default 'online'
    constraint journey_sessions_appointment_type
    check (appointment_type in ('online', 'in_person'));

create or replace function public.my_journey_sessions()
returns table (
  id uuid, journey_id uuid, seq smallint, type text, session_date date,
  session_time time, status text, meeting_url text, client_meeting_url text
)
language sql stable security definer set search_path = '' as $$
  select s.id, s.journey_id, s.position,
         case s.type when 'gift' then 'check' else s.type end,
         coalesce(s.custom_date, s.calculated_date), s.session_time, s.status,
         case when s.appointment_type = 'online' then s.meeting_url end,
         case when s.appointment_type = 'online' then c.meeting_url end
    from public.journey_sessions s
    join public.clients c on c.id = s.client_id
   where s.client_id = (select private.my_client_id())
   order by s.journey_id, s.position;
$$;
revoke execute on function public.my_journey_sessions() from public, anon;
grant execute on function public.my_journey_sessions() to authenticated;
