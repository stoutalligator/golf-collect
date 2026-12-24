-- The first three inserts (yardage page, postcard, scorecard) make way for one die-cut insert, Ducks All Day.
-- The bonus chance stays at 20% of packs. Rows match src/data/config/cards.ts.

insert into public.card_variants (set_id, id, name, rarity, odds, sort_order) values
  ('2027', 'insert-ducks', 'Ducks All Day', 'insert', 20, 3);

-- Nobody holds one yet. If somebody did, the reference from their card would stop this, and the whole change.
delete from public.card_variants
where set_id = '2027' and id in ('insert-yardage', 'insert-postcard', 'insert-scorecard');

update public.card_variants set sort_order = 4 where set_id = '2027' and id = 'eagle';
update public.card_variants set sort_order = 5 where set_id = '2027' and id = 'albatross';
