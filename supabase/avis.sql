-- Avis des testeurs, envoyés directement depuis l'appli (bouton « Donner mon avis »).
-- À exécuter UNE fois dans le projet « Bases pannes Valtra », AVANT de mettre la bêta 6 en ligne.
-- Pour lire les avis : select * from quart_d_heure.avis order by recu desc;
create table quart_d_heure.avis (
  id bigint generated always as identity primary key,
  recu timestamptz not null default now(),
  note text not null, texte text not null, metier text not null, tel text not null, version text not null
);
alter table quart_d_heure.avis enable row level security; -- aucune règle : personne ne lit ni n'écrit directement
revoke all on quart_d_heure.avis from public, anon, authenticated;

create function public.qdh_avis(p_note text, p_texte text, p_metier text, p_tel text, p_version text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if coalesce(p_note, '') not in ('', 'J''aime', 'Bof', 'Pas pour moi') then raise exception 'note inconnue'; end if;
  if coalesce(p_note, '') = '' and coalesce(btrim(p_texte), '') = '' then raise exception 'avis vide'; end if;
  -- garde-fou : au-delà de 200 avis en 24 h (abus probable), refusé ; l'appli propose alors le menu de partage
  if (select count(*) from quart_d_heure.avis where recu > now() - interval '1 day') >= 200 then raise exception 'trop d''avis'; end if;
  -- rien n'est gardé plus d'un an
  delete from quart_d_heure.avis where recu < now() - interval '1 year';
  insert into quart_d_heure.avis (note, texte, metier, tel, version)
  values (coalesce(p_note, ''), left(coalesce(p_texte, ''), 2000), left(coalesce(p_metier, ''), 80),
    case when p_tel in ('iPhone', 'Android') then p_tel else 'Autre' end, left(coalesce(p_version, '?'), 20));
end $$;
revoke all on function public.qdh_avis(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.qdh_avis(text, text, text, text, text) to anon;
