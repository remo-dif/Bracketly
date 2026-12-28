insert into public.games (slug, name, sort_order) values
  ('street-fighter-6', 'Street Fighter 6', 10),
  ('tekken-8', 'Tekken 8', 20),
  ('guilty-gear-strive', 'Guilty Gear Strive', 30)
on conflict (slug) do nothing;
