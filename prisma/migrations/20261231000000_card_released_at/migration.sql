ALTER TABLE "Card" ADD COLUMN "releasedAt" TEXT;

ALTER TABLE "Card" ADD CONSTRAINT "Card_releasedAt_check"
  CHECK ("releasedAt" ~ '^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$');

-- The date of its set, until npm run release-dates gives each print its own.
UPDATE "Card" AS c
SET "releasedAt" = to_char(s."releasedAt", 'YYYY-MM-DD')
FROM "CardSet" AS s
WHERE s.id = c."setId";
