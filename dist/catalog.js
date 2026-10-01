'use strict';
// User-supplied data. Missing schedules/prices remain distinct from demo choices.
window.ALOVE_PRICES=[
['Vé xem phim','Ghế Thường (2D)',65000,110000,'0 VNĐ (Vé 0đ) / 32.500 – 88.000 VNĐ','Mã giảm giá trực tiếp 10% – 50% tiền vé. Suất vé miễn phí (Vé 0 VNĐ).'],
['Vé xem phim','Ghế VIP / Sweetbox',90000,160000,'45.000 – 128.000 VNĐ','Mã giảm giá chuyên biệt dành cho hàng ghế VIP/Đôi (giảm 20% – 50%).'],
['Vé xem phim','Học sinh / Sinh viên (U22)',45000,65000,'36.000 – 52.000 VNĐ','Mã ưu đãi áp dụng cộng dồn trên giá HSSV đã giảm sẵn.'],
['Vé concert & show','Hạng GA / Standard',500000,1500000,'0 VNĐ (Vé 0đ) hoặc 250.000 – 1.200.000 VNĐ','Mã giảm giá đơn hàng vé Concert (10% – 50%). Vé tham dự sự kiện miễn phí (Vé 0 VNĐ).'],
['Vé concert & show','Hạng VIP / FanZone',2000000,4000000,'1.600.000 – 3.200.000 VNĐ','Voucher giảm trừ trực tiếp số tiền cố định (tối đa 500.000 VNĐ).'],
['Vé concert & show','Hạng VVIP / SVIP',5000000,10000000,'Tặng kèm Merchandise độc quyền','Tặng kèm gói Merchandise độc quyền (Áo phông, túi tote, thẻ idol).'],
['Combo bỏng nước & quà','Combo 1 Bỏng + 1 Nước',70000,95000,'0 VNĐ (Voucher Combo 0đ)','Voucher đổi trực tiếp Combo 1 Bỏng + 1 Nước miễn phí qua mã QR.'],
['Combo bỏng nước & quà','Combo 1 Bỏng + 2 Nước',100000,130000,'50.000 – 65.000 VNĐ','Mã giảm giá 50% áp dụng mua kèm combo khi đặt vé.'],
['Combo bỏng nước & quà','Merchandise Sự kiện',150000,350000,'0 VNĐ (Nhận tại quầy/cổng sự kiện)','Voucher nhận quà vật lý trực tiếp tại cổng sự kiện hoặc quầy rạp.'],
['Digital Sticker','Sticker Biểu cảm AloVé',0,0,'Tải xuống sử dụng ngay','Tải xuống điện thoại: Nhận file ảnh PNG/GIF chất lượng cao để làm Widget, hình nền hoặc Sticker nhắn tin.'],
['Digital Sticker','Sticker Chủ đề Phim & Concert',0,0,'Bộ sưu tập đặc biệt','Sưu tầm & Trang trí: Lưu vào Sổ sưu tầm (Album) trên app, dùng trang trí Profile cá nhân và Ví vé điện tử.'],
['Digital Sticker','Sticker Động & Chữ ký Idol',0,0,'Mẫu giới hạn hiếm','Tải về & Đổi quà: Xuất bộ Sticker ra ứng dụng ngoài (Zalo/Telegram/Messenger) hoặc tích lũy đủ bộ để mở Huy hiệu đặc biệt.']
].map(([group,name,min,max,blind,reward])=>({group,name,min,max,blind,reward}));
const film=(id,title,description,duration,formats,age,status,date,genre,image,trailer,cast=null)=>({id,title,description,duration,formats,age,status,date,genre,image,trailer,cast,releaseDate:date,kind:'movie',city:null,venue:null,price:65000,priceMax:110000,bookable:!status.startsWith('Sắp chiếu')});
const live=(id,title,cast,organizer,onSaleDate,date,dateText,venue,city,platform,status)=>({id,title,cast,organizer,onSaleDate,date,dateText,venue,city,platform,status,kind:'concert',genre:'Âm nhạc',duration:null,formats:null,age:null,image:null,trailer:null,price:500000,priceMax:1500000,description:null,bookable:!!date&&!['Đã kết thúc','Hết vé','Đã diễn ra','Mở bán (Cháy vé)','Sắp mở bán'].includes(status)});
window.ALOVE_CATALOG=[
film('trai-buon-nguoi','Trại Buôn Người','Cuộc giải cứu nghẹt thở khỏi sào huyệt của băng nhóm tội phạm xuyên quốc gia.',135,'2D, IMAX','T18','>100 Tỷ VNĐ (Top 1 phòng vé hiện tại)',null,'Hành động, Tâm lý','https://files.betacorp.vn/media/images/2026/09/15/official-poster-trai-buon-nguoi-final-142318-150926-62.jpg','https://www.youtube.com/watch?v=TUzx32ejTlY'),
film('an-mang-karaoke','Án Mạng Karaoke','Vụ án mạng kỳ lạ tại homestay thiền biệt lập với chiếc micro cắm ở miệng nạn nhân.',96,'2D','T16','Đang chiếu (Khởi chiếu 02/10/2026)','2026-10-02','Chưa được cung cấp','https://files.betacorp.vn/media/images/2026/09/30/an-mang-karaoke-kc-30-10-2026-kt-chuan-114723-300926-76.jpg','https://www.youtube.com/watch?v=aV4qtcKmkQo'),
film('nghi-he-so-nghi-huu','Nghỉ Hè Sợ Nghỉ Hưu','Câu chuyện hài hước, cảm động về khoảng cách thế hệ khi cha mẹ bước vào tuổi về hưu.',118,'2D','P','207,7 Tỷ VNĐ (Top 3 phim Việt ăn khách 2026)',null,'Hài, Gia đình','https://static-cgv.vncdn.vn/media/catalog/product/cache/1/image/c5f0a1eff4c394a251036189ccddaacd/z/8/z8075966316749_9fe6a8561d68d468b30c090e068011b7.jpg','https://www.youtube.com/watch?v=Yg2CKr3WpQk'),
film('trai-tim-quai-thu','Trái Tim Quái Thú (Fury/Beast Heart)','Bom tấn hành động chiến tranh gay kịch tích quy tụ dàn sao Brad Pitt, J.K. Simmons.',101,'2D, IMAX','T18','Đang chiếu (Khởi chiếu 02/10/2026)','2026-10-02','Hành động','https://files.betacorp.vn/media/images/2026/09/23/470x700-115017-230926-72.png','https://www.youtube.com/watch?v=o64OEGL6o2U','Brad Pitt, J.K. Simmons'),
film('quy-dat-tay','Quỷ Dắt Tay','Phim kinh dị Châu Á khai thác các hiện tượng tâm linh kỳ quái dẫn dắt nạn nhân.',111,'2D','T18','Đang chiếu (Khởi chiếu 02/10/2026)','2026-10-02','Kinh dị','https://cdn.galaxycine.vn/media/2026/9/22/qu-dat-tay-500_1790064318530.jpg','https://www.youtube.com/watch?v=RBcB4n54who'),
film('quyet-cua-anh-nay','Quyết Cua Anh Này','Phim hài lãng mạn Thái Lan với sự tham gia của tài tử Nadech Kugimiya.',115,'2D','T13','Đang chiếu (Khởi chiếu 02/10/2026)','2026-10-02','Hài, Tình cảm','https://files.betacorp.vn/media/images/2026/09/29/400x633-095119-290926-27.jpg','https://www.youtube.com/watch?v=C0qvz_M7opI','Nadech Kugimiya'),
film('suzume','Khóa Chặt Cửa Nào Suzume','Kiệt tác anime của Makoto Shinkai tái xuất màn ảnh rộng Việt Nam.',122,'2D, IMAX','P','Đang chiếu lại (Tái xuất 02/10/2026)','2026-10-02','Hoạt hình','https://files.betacorp.vn/media/images/2026/09/28/poster-khoa-chat-cua-nao-suzum-1-092028-280926-82.jpg','https://www.youtube.com/watch?v=EWLo2IF_NPU'),
film('an-mang-xem-hoan-hao','Án Mạng Xém Hoàn Hảo','Góc khuất và âm mưu đằng sau ánh đèn sân khấu giới giải trí Việt.',105,'2D','T16','Sắp chiếu (Khởi chiếu 09/10/2026)','2026-10-09','Chưa được cung cấp','https://files.betacorp.vn/media/images/2026/09/18/official-poster-amxhh-102129-180926-77.jpg','https://www.youtube.com/watch?v=YUESTe-oL1U'),
film('quy-an-tang-4','Quỷ Ăn Tạng 4: Hổ Tinh','Thương hiệu kinh dị tà thuật giật gân ăn khách bậc nhất Thái Lan.',111,'2D, IMAX','T18','Sắp chiếu (Khởi chiếu 09/10/2026)','2026-10-09','Kinh dị','https://files.betacorp.vn/media/images/2026/09/28/091026-quy-an-tang-4-132603-280926-92.jpg','https://www.youtube.com/watch?v=7eRbgbj_AfM'),
film('chi-chi-em-em-3','Chị Chị Em Em 3','Tác phẩm lấy cảm hứng từ chất liệu dân gian Kinh Bắc (Thị Mầu, hát quan họ).',115,'2D','T18','Sắp chiếu (Khởi chiếu 16/10/2026)','2026-10-16','Chưa được cung cấp','https://files.betacorp.vn/media/images/2026/10/01/400x633-120534-011026-90.jpg','https://www.youtube.com/watch?v=0kXa2Zdu-oI'),
film('me-min','Mẹ Mìn','Phim kỳ ảo dân gian khai thác hình tượng Mẹ Mìn bí ẩn ban điều ước nguy hiểm.',99,'2D','T16','Sắp chiếu (Khởi chiếu 23/10/2026)','2026-10-23','Kỳ ảo','https://files.betacorp.vn/media/images/2026/09/17/me-min-teaser-poster-dkkc-23102026-132757-170926-76.jpg','https://www.youtube.com/watch?v=mTylSVV6zSo'),
live('tinh-ha-say-hi','Tinh Hà "Say Hi" Concert','HIEUTHUHAI, Rhyder, Isaac, Anh Tú Atus, JSOL, GREY D,...','DatViet VAC / VieON','19/09/2026','2026-10-17','17/10/2026','Vạn Phúc City, TP.HCM','TP. Hồ Chí Minh','Ticketbox','Mở bán (Cháy vé)'),
live('mat-nham-mat-mo','Mắt Nhắm Mắt Mở Concert','Dàn nghệ sĩ Khách mời đặc biệt','Mắt Nhắm Mắt Mở Ent','10/07/2026','2026-08-01','01/08/2026','NTĐ Phú Thọ, TP.HCM','TP. Hồ Chí Minh','Ticketbox','Đã kết thúc'),
live('ve-ve-thanh-xuan','Concert Vé Về Thanh Xuân','Mỹ Tâm, Bằng Kiều, Hà Anh Tuấn, Phan Mạnh Quỳnh,...','Vi21 Media & HCC Productions','12/03/2026','2026-04-25','25/04/2026','Cung Điền Kinh Mỹ Đình, Hà Nội','Hà Nội','Ticketbox','Hết vé'),
live('ravolution-asot','Ravolution x A State of Trance (ASOT)','Armin van Buuren, Ruben de Ronde, dàn DJ EDM quốc tế','Ravolution Music Festival & ASOT','15/05/2026','2026-06-13','13/06/2026','Vạn Phúc City, TP.HCM','TP. Hồ Chí Minh','Ticketbox / Ravolution','Đã diễn ra'),
live('gai-home','Gai Home Concert','Bằng Kiều, Tự Long, Soobin, Cường Seven, Jun Phạm,...','1S Media & YeaH1 Group','05/10/2026 (Dự kiến)',null,'Tháng 11/2026','SVĐ Mỹ Đình, Hà Nội','Hà Nội','Ticketbox / VinID','Sắp mở bán'),
live('thanh-pho-mo-mang','Những Thành Phố Mơ Màng (Mùa Thu)','Vũ., Đen Vâu, Chillies, Ngọt, $weet, Hoàng Dũng, Madihu,...','Mơ Màng Entertainment','20/08/2026',null,'Tháng 11/2026','Hà Nội & TP.HCM','Hà Nội & TP.HCM','Ticketbox / Website NTMM','Đang mở bán'),
live('chillies-lai-tu-dau','Chillies - Tour "Lại Từ Đầu"','Nhóm nhạc Chillies (Khách mời đặc biệt)','Celestial Music & Warner Music VN','10/08/2026','2026-10-04','04/10/2026','NTĐ Nguyễn Du, TP.HCM','TP. Hồ Chí Minh','1Zone / Ticketbox','Sắp diễn ra'),
live('mr-siro','Mr. Siro - "Ai Cũng Giấu Trong Lòng Tảng Băng"','Mr. Siro','EGO Entertainment','05/09/2026','2026-11-01','01/11/2026','Cung Thể thao Quần Ngựa, Hà Nội','Hà Nội','Ticketbox','Đang mở bán'),
live('forestival','FORESTIVAL 2026','Hà Anh Tuấn, Mỹ Linh, Vũ., Nguyên Hà,...','Forestival Org / Ninh Bình','25/04/2026','2026-06-20','20/06/2026','Quần thể di sản Tràng An, Ninh Bình','Ninh Bình','Ticketbox / Website Forestival','Đã diễn ra'),
live('k-pulse','K-Pulse Live Concert','Các nghệ sĩ K-Pop & V-Pop đại diện','K-Pulse Event','15/05/2026','2026-06-06','06/06/2026','SVĐ Mỹ Đình, Hà Nội','Hà Nội','Ticketbox','Đã diễn ra')
];

// Verified alternate poster sources. Text dates/prices above remain user supplied.
const VERIFIED_FILM_ASSETS=[
  {
    "id": "trai-buon-nguoi",
    "image": "https://cdn.galaxycine.vn/media/2026/9/22/trai-buon-nguoi-500_1790067332155.jpg",
    "source": "https://www.galaxycine.vn/dat-ve/trai-buon-nguoi/"
  },
  {
    "id": "quyet-cua-anh-nay",
    "image": "https://cdn.galaxycine.vn/media/2026/9/24/henrys-first-date-4_1790237311455.jpg",
    "source": "https://www.galaxycine.vn/dat-ve/henrys-first-date/"
  },
  {
    "id": "trai-tim-quai-thu",
    "image": "https://cdn.galaxycine.vn/media/2026/9/28/trai-tim-quai-thu-500_1790579239253.jpg",
    "source": "https://www.galaxycine.vn/dat-ve/heart-of-the-beast/"
  },
  {
    "id": "suzume",
    "image": "https://cdn.galaxycine.vn/media/2026/9/25/suzume_1790305768094.jpg",
    "source": "https://www.galaxycine.vn/dat-ve/suzume-no-tojimari/"
  },
  {
    "id": "quy-an-tang-4",
    "image": "https://cdn.galaxycine.vn/media/2026/9/28/tee-yod-4-500_1790580765604.jpg",
    "source": "https://www.galaxycine.vn/dat-ve/death-whisperer-saming-the-werebeast/"
  },
  {
    "id": "an-mang-karaoke",
    "image": "https://static-cgv.vncdn.vn/media/catalog/product/cache/1/image/c5f0a1eff4c394a251036189ccddaacd/_/n/_n_m_ng_karaoke_-_dkkkc_02.10.2026_-_kt_chu_n.jpg",
    "source": "https://www.cgv.vn/default/an-mang-karaoke.html"
  },
  {
    "id": "an-mang-xem-hoan-hao",
    "image": "https://static-cgv.vncdn.vn/media/catalog/product/cache/1/image/c5f0a1eff4c394a251036189ccddaacd/3/5/350x495-amxhh_.jpg",
    "source": "https://www.cgv.vn/default/an-mang-xem-hoan-hao.html"
  },
  {
    "id": "me-min",
    "image": "https://static-cgv.vncdn.vn/media/catalog/product/cache/1/image/c5f0a1eff4c394a251036189ccddaacd/m/_/m_m_n_-_teaser_poster_-_dkkc_23102026.jpg",
    "source": "https://www.cgv.vn/default/me-min.html"
  },
  {
    "id": "chi-chi-em-em-3",
    "image": "https://cdn.galaxycine.vn/media/2026/10/1/chi-chi-em-em-3-500_1790828877447.jpg",
    "source": "https://www.galaxycine.vn/dat-ve/chi-chi-em-em-3/"
  }
];
for(const asset of VERIFIED_FILM_ASSETS){const event=window.ALOVE_CATALOG.find(e=>e.id===asset.id);if(event){event.image=asset.image;event.posterSource=asset.source;}}
window.ALOVE_CATALOG.find(e=>e.id==="an-mang-karaoke").genre="Hài, Hồi hộp";
window.ALOVE_CATALOG.find(e=>e.id==="an-mang-xem-hoan-hao").genre="Hài";

// Concert poster sources; project event data remains as supplied by the group.
const VERIFIED_CONCERT_ASSETS=[
  {
    "id": "tinh-ha-say-hi",
    "image": "https://salt.tkbcdn.com/ts/ds/04/c4/d7/1588077ab74e3427e132431a3c7ff92e.jpeg",
    "source": "https://ticketbox.vn/tinh-ha-say-hi-dem-3-26590",
    "title": "Tinh Hà Say Hi Concert",
    "edition": "Đêm 3 — 14.11.2026, VEC",
    "reference": true,
    "actualTitle": "Tinh Hà Say Hi Concert - Đêm 3",
    "note": "Exact concert franchise; poster is the verified Đêm 3 edition, not an unspecified date.",
    "caption": "Poster tham khảo: Đêm 3, 14/11/2026 tại VEC."
  },
  {
    "id": "mat-nham-mat-mo",
    "image": "https://salt.tkbcdn.com/ts/ds/cc/b1/6e/79414df0ff699d9c72b96ff78223ae68.jpeg",
    "source": "https://ticketbox.vn/mat-nham-mat-mo-concert-26239",
    "title": "Mắt Nhắm Mắt Mở Concert",
    "edition": "01.08.2026, Nhà Thi Đấu Phú Thọ",
    "reference": false,
    "actualTitle": "MẮT NHẮM MẮT MỞ CONCERT",
    "note": "Official artist membership and ticket terms identify DatVietVAC/Vie Channel as partner/organizer rather than the supplied Mắt Nhắm Mắt Mở Ent.",
    "caption": "Poster Mắt Nhắm Mắt Mở Concert, 01/08/2026 tại Phú Thọ."
  },
  {
    "id": "ve-ve-thanh-xuan",
    "image": "https://media.phunumoi.net.vn/files/nguyenthihongnhung03/2026/03/12/concert-vvtx_poster-full_update-112820.jpg",
    "source": "https://phunumoi.net.vn/cu-bat-tay-chan-dong-showbiz-giua-hoang-cong-cuong-ho-hoai-anh-va-vo-van-tam-tai-hien-ky-uc-am-nhac-cua-the-he-8x-9x-d338456.html",
    "title": "Concert Vé Về Thanh Xuân",
    "edition": "25.04.2026, Cung Điền kinh Mỹ Đình",
    "reference": true,
    "actualTitle": "Vé về thanh xuân",
    "note": "Organizer matches Vi21 Media/HCC Productions; verified poster lineup includes Mỹ Linh, Lam Trường, Cẩm Ly, Phương Thanh, Bằng Kiều and others. Does not verify supplied Mỹ Tâm/Hà Anh Tuấn/Phan Mạnh Quỳnh lineup.",
    "caption": "Poster Vé Về Thanh Xuân, 25/04/2026. Danh sách nghệ sĩ trên poster khác tài liệu nhóm."
  },
  {
    "id": "ravolution-asot",
    "image": "https://static.wixstatic.com/media/c1b317_2a4e158cc92545a9bc357f598dfaf425~mv2.jpg",
    "source": "https://www.ravolution.asia/ravo10years",
    "title": "Ravolution x A State of Trance (ASOT)",
    "edition": "13.06.2026, Vạn Phúc City",
    "reference": false,
    "actualTitle": "RAVO 10 YEARS x A State Of Trance Vietnam",
    "note": "Official full lineup poster visibly confirms Armin van Buuren and Ruben de Ronde.",
    "caption": "Poster RAVO 10 YEARS × A State of Trance, 13/06/2026."
  },
  {
    "id": "gai-home",
    "image": "https://salt.tkbcdn.com/ts/ds/74/ca/18/173014220d7b30fb44d26955187b13e9.png",
    "source": "https://blog.ticketbox.vn/posts/co-gi-dang-cho-cac-gai-con-tai-gai-home-concert-",
    "title": "Gai Home Concert",
    "edition": "26.04.2026, Vinhomes Ocean Park 3",
    "reference": false,
    "actualTitle": "GAI HOME CONCERT",
    "note": "Official Ticketbox event title and location poster; YeaH1 and 1Production logos visible.",
    "caption": "Poster tham khảo: Gai Home, 26/04/2026 tại Vinhomes Ocean Park 3."
  },
  {
    "id": "chillies-lai-tu-dau",
    "image": "https://media.faniesta.com/uploads/qr/bf19cb2e-6830-490c-a6fc-c47992e2c4ac-Heading%20banner%20%282%29.png",
    "source": "https://ticket.1zone.vn/en/events/chillies-tour-lai-tu-dau",
    "title": "CHILLIES - TOUR LẠI TỪ ĐẦU - HÀ NỘI",
    "edition": "Tour Lại Từ Đầu 2026, Hà Nội 26–27/09/2026. Exact program title; organizer attribution in supplied data not verified.",
    "caption": "Poster tham khảo: Tour Lại Từ Đầu, Hà Nội 26–27/09/2026."
  },
  {
    "id": "mr-siro",
    "image": "https://salt.tkbcdn.com/ts/ds/86/5b/d1/733e80b070369f828c0a0c933abb35bd.jpg",
    "source": "https://ticketbox.vn/siro-fan-concert-ha-noi-25608",
    "title": "Mr Siro - Fan Concert - Ai Cũng Giấu Trong Lòng Tảng Băng - Hà Nội",
    "edition": "Hà Nội 2026 fan concert. Exact program title; supplied EGO Entertainment organizer not verified.",
    "caption": "Poster tham khảo: Mr Siro Fan Concert — Hà Nội, 29/03/2026."
  },
  {
    "id": "forestival",
    "image": "https://salt.tkbcdn.com/ts/ds/1d/76/0a/92e5cd05b44a5c9b40f675b1b2e15153.jpg",
    "source": "https://ticketbox.vn/forestival-2026-25844",
    "title": "FORESTIVAL | CHIẾN BINH BÌNH MINH 2026",
    "edition": "30/05/2026, Quảng trường Bình Minh, Ninh Bình. Exact year and brand; official lineup differs from supplied lineup.",
    "caption": "Poster tham khảo: FORESTIVAL 2026, 30/05/2026. Lịch và nghệ sĩ trên poster khác tài liệu nhóm."
  },
  {
    "id": "thanh-pho-mo-mang",
    "image": "https://ntpmm.com/wp-content/uploads/2024/11/NTPMM-AUTUMN-2022.png.webp",
    "source": "https://ntpmm.com/festival-journeys/ntpmm-autumn-2022/",
    "title": "NTPMM AUTUMN 2022",
    "edition": "REFERENCE CANDIDATE ONLY: Autumn 2022, 11/09/2022, Công viên Yên Sở. Supplied unspecific Mùa Thu edition and lineup not verified.",
    "caption": "Poster tham khảo: Những Thành Phố Mơ Màng — Autumn 2022."
  },
  {
    "id": "k-pulse",
    "image": "https://thethaovanhoa.mediacdn.vn/thumb_w/1000/372676912336973824/2026/5/19/k-pulseupdate-poster0518-17791496217061016896440.jpg",
    "source": "https://thethaovanhoa.vn/k-pulse-hanoi-2026-dai-nhac-hoi-k-pop-dau-tien-tai-ha-noi-chinh-thuc-khoi-dong-20260519071549494.htm",
    "title": "K-PULSE HANOI 2026",
    "caption": "Poster tham khảo: K-PULSE HANOI 2026, 06–07/06/2026 tại Mỹ Đình."
  }
];
for(const asset of VERIFIED_CONCERT_ASSETS){const event=window.ALOVE_CATALOG.find(e=>e.id===asset.id);if(event){event.image=asset.image;event.posterSource=asset.source;event.posterCaption=asset.caption;}}
