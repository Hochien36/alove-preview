ALTER TABLE users ADD COLUMN verified_u22 INTEGER NOT NULL DEFAULT 0 CHECK(verified_u22 IN (0,1));
UPDATE shows SET prices=json_set(prices,'$.u22',45000) WHERE id='sample-movie' AND NOT EXISTS(SELECT 1 FROM orders WHERE orders.show_id=shows.id);
