delete from public.game_forms
where version_group_id in (select id from public.version_groups where slug in ('colosseum', 'xd', 'champions'));

delete from public.games
where version_group_id in (select id from public.version_groups where slug in ('colosseum', 'xd', 'champions'));

delete from public.version_groups where slug in ('colosseum', 'xd', 'champions');
