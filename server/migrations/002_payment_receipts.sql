ALTER TABLE payments ADD COLUMN bank_reference TEXT;
ALTER TABLE payments ADD COLUMN received_amount INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX unique_bank_receipt ON payments(bank_reference) WHERE bank_reference IS NOT NULL;
