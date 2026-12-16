-- Demo credentials:
--   admin@carrental.kz / admin12345
--   alex@example.kz  / demo12345
--   maya@example.kz  / demo12345
INSERT INTO users (email, password_hash, full_name, phone, role) VALUES
    ('admin@carrental.kz', '$2a$10$gexXKsuMt5riTBq/.oRqZe.DyzBeGsMXH0LWu1PNizgrryzr9Gsmq', 'Администратор', '+77000000001', 'admin'),
    ('alex@example.kz', '$2a$10$PVDfMI1mhQq62tfhGtXjD.cIUh8s69.vBtA99Ra63uFwhFhkKFTVK', 'Алексей Иванов', '+77001234567', 'user'),
    ('maya@example.kz', '$2a$10$PVDfMI1mhQq62tfhGtXjD.cIUh8s69.vBtA99Ra63uFwhFhkKFTVK', 'Мая Садыкова', '+77007654321', 'user')
ON CONFLICT (email) DO UPDATE SET
    password_hash = EXCLUDED.password_hash,
    full_name = EXCLUDED.full_name,
    phone = EXCLUDED.phone,
    role = EXCLUDED.role;

INSERT INTO cars
(brand, model, car_class, year, transmission, fuel, seats, price_per_day, rating, review_count, available, description, images, features)
VALUES
('Toyota','Camry','премиум',2024,'автомат','бензин',5,18000,4.9,126,true,'Комфортный бизнес-седан для деловых поездок.', '["https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb"]', '["Кожаный салон","Круиз-контроль"]'),
('Kia','Rio','эконом',2023,'автомат','бензин',5,9500,4.7,84,true,'Экономичный городской седан.', '["https://images.unsplash.com/photo-1623869675788-3c03d3bd2e35"]', '["Камера заднего вида","Bluetooth"]'),
('Hyundai','Tucson','SUV',2024,'автомат','бензин',5,22000,4.8,97,true,'Просторный кроссовер для семьи.', '["https://images.unsplash.com/photo-1609521263047-f8f205293f24"]', '["Полный привод","ADAS"]'),
('BMW','520i','премиум',2023,'автомат','бензин',5,45000,5.0,64,true,'Премиальный седан с динамичным характером.', '["https://images.unsplash.com/photo-1555215695-3004980ad54e"]', '["Панорамная крыша","Проекция"]'),
('Lada','Vesta','эконом',2022,'механика','бензин',5,7000,4.5,51,true,'Надёжный автомобиль для коротких поездок.', '["https://images.unsplash.com/photo-1549317661-bd32c8ce0db2"]', '["Кондиционер","USB"]'),
('Kia','Sportage','SUV',2024,'автомат','гибрид',5,25000,4.8,73,true,'Современный гибридный кроссовер.', '["https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6"]', '["Гибрид","Люк"]'),
('Mercedes-Benz','E200','премиум',2024,'автомат','бензин',5,52000,4.9,58,true,'Бизнес-седан максимального комфорта.', '["https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8"]', '["Burmester","Пневмоподвеска"]'),
('Chevrolet','Cobalt','эконом',2023,'автомат','бензин',5,8500,4.6,42,true,'Просторный седан по разумной цене.', '["https://images.unsplash.com/photo-1494976388531-d1058494cdd8"]', '["Кондиционер","Парктроники"]'),
('Tesla','Model 3','электро',2024,'автомат','электро',5,32000,4.9,112,true,'Электроседан с высокой дальностью хода.', '["https://images.unsplash.com/photo-1560958089-b8a1929cea89"]', '["Autopilot","Быстрая зарядка"]'),
('Hyundai','Ioniq 5','электро',2024,'автомат','электро',5,36000,4.8,68,true,'Электрокроссовер нового поколения.', '["https://images.unsplash.com/photo-1619767886558-efdc259cde1a"]', '["800V зарядка","V2L"]'),
('Toyota','Land Cruiser','SUV',2023,'автомат','дизель',7,48000,4.9,89,false,'Полноразмерный внедорожник для сложных маршрутов.', '["https://images.unsplash.com/photo-1533473359331-0135ef1b58bf"]', '["7 мест","Раздатка"]'),
('Volkswagen','ID.4','электро',2023,'автомат','электро',5,29000,4.7,45,true,'Практичный электрокроссовер.', '["https://images.unsplash.com/photo-1619767886558-efdc259cde1a"]', '["IQ.Drive","Зарядка"]'),
('Audi','A6','премиум',2023,'автомат','бензин',5,41000,4.8,71,true,'Деловой седан с quattro и комфортным салоном.', '["https://images.unsplash.com/photo-1603584173870-7f23fdae1b7a"]', '["quattro","Matrix LED"]'),
('Mercedes-Benz','GLE','SUV',2024,'автомат','дизель',5,58000,4.9,53,true,'Премиальный кроссовер для дальних поездок.', '["https://images.unsplash.com/photo-1519641471654-76ce0107ad1b"]', '["Пневмоподвеска","360 камер"]'),
('Jetour','Dashing','SUV',2024,'автомат','бензин',5,21000,4.6,38,true,'Современный кроссовер с богатой комплектацией.', '["https://images.unsplash.com/photo-1519641471654-76ce0107ad1b"]', '["Панорамная крыша","ADAS"]'),
('Porsche','Taycan','электро',2024,'автомат','электро',4,75000,5.0,32,true,'Спортивный электрический седан.', '["https://images.unsplash.com/photo-1503376780353-7e6692767b70"]', '["Sport Chrono","800V"]'),
('Toyota','Corolla','эконом',2023,'автомат','гибрид',5,12000,4.8,91,true,'Экономичный гибрид с мягкой подвеской.', '["https://images.unsplash.com/photo-1623869675788-3c03d3bd2e35"]', '["Гибрид","Apple CarPlay"]'),
('Changan','CS75 Plus','SUV',2024,'автомат','бензин',5,23000,4.7,49,true,'Комфортный кроссовер с цифровой панелью.', '["https://images.unsplash.com/photo-1542362567-b07e54358753"]', '["360 камер","Круиз-контроль"]');

INSERT INTO bookings (car_id, user_id, start_date, end_date, total, status, extras)
VALUES
(1,2,CURRENT_DATE - 4,CURRENT_DATE - 2,57500,'completed','{"gps":true,"insurance":true}'),
(2,3,CURRENT_DATE + 4,CURRENT_DATE + 6,30000,'pending','{"childSeat":true}');
