-- The first three inserts (yardage page, postcard, scorecard) make way for one die-cut insert, Ducks All Day.
-- The bonus chance stays at 20% of packs. Rows match src/data/config/cards.ts.

insert into public.card_variants (set_id, id, name, rarity, odds, sort_order) values
  ('2027', 'insert-ducks', 'Ducks All Day', 'insert', 20, 3);

-- A card someone already holds keeps its variant row, with no chance of being pulled again.
update public.card_variants set odds = 0
where set_id = '2027' and id in ('insert-yardage', 'insert-postcard', 'insert-scorecard');

delete from public.card_variants v
where v.set_id = '2027' and v.id in ('insert-yardage', 'insert-postcard', 'insert-scorecard')
  and not exists (select 1 from public.course_cards c where c.set_id = v.set_id and c.variant = v.id);

update public.card_variants set sort_order = 4 where set_id = '2027' and id = 'eagle';
update public.card_variants set sort_order = 5 where set_id = '2027' and id = 'albatross';
