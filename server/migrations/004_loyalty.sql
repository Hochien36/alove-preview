ALTER TABLE gifts ADD COLUMN kind TEXT NOT NULL DEFAULT 'physical' CHECK(kind IN ('physical','sticker','voucher'));
ALTER TABLE gifts ADD COLUMN rules TEXT NOT NULL DEFAULT '{}';
ALTER TABLE gifts ADD COLUMN asset_path TEXT;
ALTER TABLE gifts ADD COLUMN sticker_key TEXT;
ALTER TABLE box_credits ADD COLUMN source_order_id TEXT REFERENCES orders(id);
ALTER TABLE box_credits ADD COLUMN source_type TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE box_credits ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 1;
ALTER TABLE box_credits ADD COLUMN revoked_at INTEGER;
ALTER TABLE box_opens ADD COLUMN credit_id TEXT REFERENCES box_credits(id);
ALTER TABLE box_opens ADD COLUMN draw_snapshot TEXT NOT NULL DEFAULT '{}';
ALTER TABLE user_gifts ADD COLUMN reward_snapshot TEXT NOT NULL DEFAULT '{}';
ALTER TABLE user_gifts ADD COLUMN expires_at INTEGER;
ALTER TABLE user_gifts ADD COLUMN revoked_at INTEGER;
CREATE TABLE collection_awards(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),collection_key TEXT NOT NULL,source_gifts TEXT NOT NULL,is_demo INTEGER NOT NULL,created_at INTEGER NOT NULL,UNIQUE(user_id,collection_key));
CREATE TABLE vouchers(id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,user_id TEXT NOT NULL REFERENCES users(id),user_gift_id TEXT UNIQUE REFERENCES user_gifts(id),collection_award_id TEXT UNIQUE REFERENCES collection_awards(id),rules TEXT NOT NULL,is_demo INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','reserved','used','revoked')),order_id TEXT REFERENCES orders(id),expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL);
ALTER TABLE orders ADD COLUMN voucher_id TEXT REFERENCES vouchers(id);
CREATE TABLE voucher_uses(order_id TEXT PRIMARY KEY REFERENCES orders(id),voucher_id TEXT NOT NULL REFERENCES vouchers(id),discount INTEGER NOT NULL,state TEXT NOT NULL CHECK(state IN ('reserved','released','used')));
CREATE TABLE loyalty_refund_reviews(order_id TEXT PRIMARY KEY REFERENCES orders(id),actor_id TEXT NOT NULL REFERENCES users(id),details TEXT NOT NULL,note TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE INDEX credits_source_order ON box_credits(source_order_id);
CREATE INDEX opens_credit ON box_opens(credit_id);
CREATE INDEX vouchers_user ON vouchers(user_id,status);
UPDATE gifts SET active=0 WHERE name='Quà mẫu AloVé' AND is_demo=1;
INSERT INTO gifts(id,name,description,stock,weight,is_demo,kind,asset_path,sticker_key) VALUES
 ('alove-sticker-chill','Alo Chill','Sticker AloVé: thư giãn cùng màn ảnh.',10000,10,0,'sticker','/assets/sticker-chill.svg','chill'),
 ('alove-sticker-popcorn','Alo Bắp','Sticker AloVé: bạn đồng hành của giờ xem phim.',10000,9,0,'sticker','/assets/sticker-popcorn.svg','popcorn'),
 ('alove-sticker-music','Alo Nhạc','Sticker AloVé: nhịp điệu concert.',10000,9,0,'sticker','/assets/sticker-music.svg','music'),
 ('alove-sticker-heart','Alo Tim','Sticker AloVé: những cuộc hẹn đáng nhớ.',10000,9,0,'sticker','/assets/sticker-heart.svg','heart'),
 ('alove-sticker-star','Alo Sao','Sticker AloVé: khoảnh khắc tỏa sáng.',10000,9,0,'sticker','/assets/sticker-star.svg','star'),
 ('alove-sticker-ticket','Alo Vé','Sticker AloVé: hẹn bạn tại sự kiện tiếp theo.',10000,9,0,'sticker','/assets/sticker-ticket.svg','ticket');
INSERT INTO gifts(id,name,description,stock,weight,is_demo,kind,rules) VALUES
 ('alove-voucher-10','Giảm 10% · tối đa 20.000đ','Đơn vé từ 150.000đ, hạn 30 ngày. Không cộng dồn mã khác.',200,25,0,'voucher','{"percent":10,"maxDiscount":20000,"minSpend":150000,"eventKind":"any","validDays":30}'),
 ('alove-voucher-20','Giảm 20% · tối đa 40.000đ','Đơn vé từ 200.000đ, hạn 30 ngày. Không cộng dồn mã khác.',50,7,0,'voucher','{"percent":20,"maxDiscount":40000,"minSpend":200000,"eventKind":"any","validDays":30}');
INSERT INTO gifts(id,name,description,stock,weight,active,is_demo,kind,rules) VALUES
 ('alove-combo-pending','Voucher combo bỏng nước','Chưa mở: cần người vận hành cung cấp combo, tồn kho và điều kiện nhận.',0,12,0,0,'physical','{"validDays":30}'),
 ('alove-free-film-pending','Voucher vé phim tối đa 65.000đ','Chưa mở: cần người vận hành xác nhận ngân sách và tồn kho.',0,1,0,0,'voucher','{"percent":100,"maxDiscount":65000,"minSpend":0,"eventKind":"movie","validDays":30}');
UPDATE settings SET value=json_set(value,'$.label','AloVé — Mua vé, nhận bất ngờ','$.rules',json('{"base":1,"spendStep":200000,"maxPerOrder":5,"firstCheckin":1}')) WHERE key='box_config';
