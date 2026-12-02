-- Informativa privacy 1.0: dati del titolare del trattamento per studio
-- (white label: nome, qualifica, partita IVA e indirizzo non stanno nel codice).
--
--   * studios.app_name: nome dell'app per i clienti dello studio, usato
--     nell'informativa e nel consenso (senza valore: il nome dello studio).
--   * studios.privacy_holder: titolare, es. "dott. Fabio Rossi".
--   * studios.privacy_qualification: qualifica e iscrizione all'albo.
--   * studios.vat_number, studios.legal_address: partita IVA e sede.
--   * L'email dei contatti è la colonna già esistente contact_email.
--   * get_studio_privacy(slug): lettura pubblica (pagina /privacy e
--     attivazione, prima del login), come get_studio_branding.

alter table public.studios
  add column app_name text check (char_length(app_name) between 1 and 80),
  add column privacy_holder text check (char_length(privacy_holder) between 1 and 120),
  add column privacy_qualification text check (char_length(privacy_qualification) between 1 and 200),
  add column vat_number text check (char_length(vat_number) between 1 and 30),
  add column legal_address text check (char_length(legal_address) between 1 and 200);

create or replace function public.get_studio_privacy(p_slug text)
returns table (
  name text,
  app_name text,
  holder text,
  qualification text,
  vat_number text,
  address text,
  email text
)
language sql stable security definer set search_path = '' as $$
  select s.name, s.app_name, s.privacy_holder, s.privacy_qualification,
         s.vat_number, s.legal_address, s.contact_email
    from public.studios s
   where s.slug = p_slug;
$$;
revoke execute on function public.get_studio_privacy(text) from public;
grant execute on function public.get_studio_privacy(text) to anon, authenticated;
