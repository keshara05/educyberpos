-- Optional Sample Seed Data for Eduflex & Cybercore ERP
-- Run after supabase/schema.sql

INSERT INTO wallets (provider_name, wallet_type, current_balance, commission_percent)
VALUES
  ('Dialog', 'RELOAD', 18450.00, 5.00),
  ('Mobitel', 'RELOAD', 12200.00, 4.50),
  ('Hutch', 'RELOAD', 6800.00, 5.50),
  ('Airtel', 'RELOAD', 4500.00, 5.00),
  ('Utility Float', 'BILL_PAY', 45000.00, 0.00)
ON CONFLICT DO NOTHING;

INSERT INTO products (
  business_unit, item_type, name, barcode, category, buying_price, selling_price,
  wholesale_price, stock_qty, min_stock_alert, warranty_months, has_serial, metadata
) VALUES
  ('EDUFLEX', 'PHYSICAL', 'Atlas CR Book 200 Pages (Single Rule)', '890123400101', 'Exercise Books', 220.00, 290.00, 260.00, 84, 15, 0, FALSE, '{"brand":"Atlas","grade":"All"}'),
  ('EDUFLEX', 'PHYSICAL', 'Promate Exercise Book 160 Pages', '890123400102', 'Exercise Books', 155.00, 210.00, 190.00, 62, 15, 0, FALSE, '{"brand":"Promate"}'),
  ('EDUFLEX', 'PHYSICAL', 'Atlas Chooty Ballpoint Pen (Blue)', '890123400103', 'Writing Instruments', 24.00, 35.00, 30.00, 140, 25, 0, FALSE, '{"brand":"Atlas"}'),
  ('EDUFLEX', 'PHYSICAL', 'Past Paper Pack — O/L Mathematics', '890123400104', 'Study Guides', 480.00, 650.00, 580.00, 14, 5, 0, FALSE, '{"grade":"Grade 11","publisher":"MasterGuide"}'),
  ('EDUFLEX', 'SERVICE', 'A4 Photocopy (Black & White)', 'SRV-COPY-A4', 'Copy & Print', 4.50, 15.00, 10.00, 0, 0, 0, FALSE, '{"unit":"Per Page"}'),
  ('EDUFLEX', 'SERVICE', 'A4 Laser Printout (Color)', 'SRV-PRINT-CLR', 'Copy & Print', 18.00, 60.00, 45.00, 0, 0, 0, FALSE, '{"unit":"Per Page"}'),
  ('EDUFLEX', 'SERVICE', 'A4 Document Laminating (125 Mic)', 'SRV-LAM-A4', 'Laminating', 28.00, 100.00, 80.00, 0, 0, 0, FALSE, '{"unit":"Per Sheet"}'),
  ('CYBERCORE', 'PHYSICAL', 'Samsung Galaxy A15 5G (128GB)', '8806095123401', 'Mobile Phones', 46500.00, 54900.00, NULL, 3, 2, 12, TRUE, '{"brand":"Samsung","model":"SM-A156E"}'),
  ('CYBERCORE', 'PHYSICAL', 'Redmi Note 13 (8GB / 256GB)', '6941812765402', 'Mobile Phones', 53000.00, 61500.00, NULL, 2, 2, 12, TRUE, '{"brand":"Xiaomi","model":"Redmi Note 13"}'),
  ('CYBERCORE', 'PHYSICAL', 'Anker PowerPort III 20W USB-C Charger', '194644098701', 'Accessories', 2650.00, 3900.00, 3400.00, 11, 4, 6, FALSE, '{"brand":"Anker"}'),
  ('CYBERCORE', 'PHYSICAL', 'Baseus Type-C Braided Cable 1.2m', '693217261201', 'Accessories', 680.00, 1250.00, 1000.00, 18, 5, 3, FALSE, '{"brand":"Baseus"}'),
  ('CYBERCORE', 'PHYSICAL', 'iPhone 13 OLED Display Assembly (Spare)', 'PRT-IP13-OLED', 'Spare Parts', 18500.00, 26500.00, NULL, 4, 2, 3, FALSE, '{"brand":"Apple Part"}'),
  ('CYBERCORE', 'PHYSICAL', 'Samsung A15 Charging Sub-Board (Spare)', 'PRT-A15-CHG', 'Spare Parts', 1450.00, 2800.00, NULL, 6, 3, 1, FALSE, '{"brand":"Samsung Part"}')
ON CONFLICT DO NOTHING;
