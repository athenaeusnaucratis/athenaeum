-- Run in Postgres: does the escaped pattern from ilikeExact() match exactly
-- the stored names it should? Each row: stored value, pattern as ilikeExact
-- returns it, expected match. Any row with ok = false is a failure.
-- Postgres's default ILIKE escape character is the backslash.
select stored, pattern, expected, (stored ilike pattern) = expected as ok
from (values
  -- must pass: same name, any case
  ('Grant Achatz',           'Grant Achatz',          true),
  ('grant achatz',           'Grant Achatz',          true),
  ('HarperCollins',          'harpercollins',         true),
  ('Éditions Hachette',      'éditions hachette',     true),
  ('100% Natural',           '100\% Natural',         true),
  ('J_hn',                   'J\_hn',                 true),
  ('Back\slash',             'Back\\slash',           true),
  -- must fail: near-misses that must not match
  ('Phaidon Press',          'Phaidon',               false),
  ('Phaidon',                'Phaidon Press',         false),
  ('John',                   'J\_hn',                 false),
  ('1000 Natural',           '100\% Natural',         false),
  ('100 and more Natural',   '100\% Natural',         false),
  ('Grant Achatz ',          'Grant Achatz',          false),
  ('Grant  Achatz',          'Grant Achatz',          false),
  ('Harper Collins',         'HarperCollins',         false),
  ('Chronicle Books Llc',    'Chronicle Books',       false),
  -- unsure: decided here
  ('Irma Rombauer',          'Irma S. Rombauer',      false), -- variants are merged by hand, not matched
  ('Mcgee',                  'McGee',                 true)   -- case-insensitive by design
) as t(stored, pattern, expected);
