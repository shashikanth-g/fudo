-- ==============================================================================
-- Migration: 004_seed_sample_data.sql
-- Description: Seed sample Bengaluru food places and linked dishes for local testing
-- Order of execution: 4 of 4
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Insert 10 Sample Dishes
-- ------------------------------------------------------------------------------
insert into public.dishes (id, name)
values
  ('11111111-1111-1111-1111-000000000001', 'Vada Pav'),
  ('11111111-1111-1111-1111-000000000002', 'Masala Dosa'),
  ('11111111-1111-1111-1111-000000000003', 'Filter Coffee'),
  ('11111111-1111-1111-1111-000000000004', 'Hyderabadi Dum Biryani'),
  ('11111111-1111-1111-1111-000000000005', 'Steamed Momos'),
  ('11111111-1111-1111-1111-000000000006', 'Death By Chocolate'),
  ('11111111-1111-1111-1111-000000000007', 'Craft IPA Beer'),
  ('11111111-1111-1111-1111-000000000008', 'All American Chicken Burger'),
  ('11111111-1111-1111-1111-000000000009', 'Neer Dosa with Fish Curry'),
  ('11111111-1111-1111-1111-000000000010', 'Ginger Masala Chai')
on conflict (lower(name)) do nothing;

-- ------------------------------------------------------------------------------
-- 2. Insert 12 Sample Places in Bengaluru
-- Areas: Indiranagar, Koramangala, Jayanagar, Malleshwaram, MG Road, Whitefield
-- Note: Points are created as ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
-- ------------------------------------------------------------------------------
insert into public.places (
  id,
  name,
  place_type,
  description,
  address,
  location,
  cover_url,
  price_tier,
  diet_type,
  timings,
  owner_id,
  created_by,
  status,
  source,
  rating_avg,
  rating_count
) values
  (
    '22222222-2222-2222-2222-000000000001',
    'SAMPLE Vada Pav Stall',
    'street_food',
    'Crispy hot batata vada served with zesty garlic chutney and fried chillies.',
    '100 Feet Road, Indiranagar, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6408, 12.9784), 4326)::geography,
    'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600',
    1,
    'veg',
    '{"open": "16:00", "close": "22:30", "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.60,
    85
  ),
  (
    '22222222-2222-2222-2222-000000000002',
    'SAMPLE Malleshwaram Dosa Corner',
    'restaurant',
    'Legendary benne masala dosa with crisp golden crust and aromatic coconut chutney.',
    '7th Cross, Margosa Road, Malleshwaram, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.5643, 13.0031), 4326)::geography,
    'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=600',
    2,
    'veg',
    '{"open": "07:30", "close": "21:00", "days": ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.80,
    320
  ),
  (
    '22222222-2222-2222-2222-000000000003',
    'SAMPLE Artisanal Coffee Roastery',
    'cafe',
    'Specialty pour-overs, cold brews, and fresh bakes in a cozy minimalist ambiance.',
    '4th Block, 80 Feet Road, Koramangala, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography,
    'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=600',
    3,
    'both',
    '{"open": "08:00", "close": "23:00", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.40,
    140
  ),
  (
    '22222222-2222-2222-2222-000000000004',
    'SAMPLE Toit Style Craft Brews',
    'resto_bar',
    'Lively microbrewery serving classic ales, wood-fired pizzas, and gourmet pub bites.',
    '100 Feet Road, near Defence Colony, Indiranagar, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6420, 12.9792), 4326)::geography,
    'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600',
    4,
    'both',
    '{"open": "12:00", "close": "01:00", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.70,
    410
  ),
  (
    '22222222-2222-2222-2222-000000000005',
    'SAMPLE Heritage Tiffin Hall',
    'restaurant',
    'Old-school Bangalore tiffin room famed for traditional filter coffee and rava idli.',
    'Gandhi Bazaar, near Jayanagar boundary, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.5838, 12.9308), 4326)::geography,
    'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600',
    2,
    'veg',
    '{"open": "06:30", "close": "11:30", "days": ["Mon", "Tue", "Wed", "Thu", "Sat", "Sun"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.65,
    290
  ),
  (
    '22222222-2222-2222-2222-000000000006',
    'SAMPLE Andhra Biryani House',
    'restaurant',
    'Spicy aromatic Andhra dum biryani layered with tender meat and fiery salan.',
    '1st Cross, KHB Colony, 5th Block Koramangala, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6210, 12.9340), 4326)::geography,
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600',
    3,
    'both',
    '{"open": "11:30", "close": "23:00", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.55,
    350
  ),
  (
    '22222222-2222-2222-2222-000000000007',
    'SAMPLE Corner Sundae Parlour',
    'bakery_desserts',
    'Classic ice cream sundaes, hot chocolate fudge, and rich seasonal dessert bowls.',
    '9th Main, 4th Block, Jayanagar, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.5850, 12.9295), 4326)::geography,
    'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600',
    2,
    'veg',
    '{"open": "11:00", "close": "23:30", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.50,
    195
  ),
  (
    '22222222-2222-2222-2222-000000000008',
    'SAMPLE Himalayan Momos Cart',
    'street_food',
    'Steaming hot chicken and vegetable momos with authentic spicy red chili chutney.',
    'Koramangala Club Road, 6th Block, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6185, 12.9360), 4326)::geography,
    'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=600',
    1,
    'both',
    '{"open": "17:00", "close": "22:00", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.30,
    90
  ),
  (
    '22222222-2222-2222-2222-000000000009',
    'SAMPLE Express Chai & Samosa',
    'beverages',
    'Freshly brewed ginger cardamom tea and piping hot samosas for quick refreshment.',
    'MG Road Metro Station Promenade, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6097, 12.9756), 4326)::geography,
    'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=600',
    1,
    'veg',
    '{"open": "07:00", "close": "21:30", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.15,
    65
  ),
  (
    '22222222-2222-2222-2222-000000000010',
    'SAMPLE Coastal Coastal Fine Dine',
    'restaurant',
    'Gourmet Mangalorean and coastal seafood recipes prepared with authentic spices.',
    'Residency Road, near MG Road, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6115, 12.9740), 4326)::geography,
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600',
    5,
    'both',
    '{"open": "12:30", "close": "23:30", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.75,
    210
  ),
  (
    '22222222-2222-2222-2222-000000000011',
    'SAMPLE Gourmet Burger Joint',
    'fast_food',
    'Hearty smashed beef and chicken burgers, crispy fries, and thick milkshakes.',
    '12th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.6390, 12.9770), 4326)::geography,
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600',
    3,
    'both',
    '{"open": "11:00", "close": "23:00", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.45,
    230
  ),
  (
    '22222222-2222-2222-2222-000000000012',
    'SAMPLE Tech Park Microbrewery',
    'resto_bar',
    'Artisanal handcrafted microbrews paired with live jazz and fine global dining.',
    'EPIP Zone, Whitefield, Bengaluru',
    ST_SetSRID(ST_MakePoint(77.7500, 12.9698), 4326)::geography,
    'https://images.unsplash.com/photo-1572116469696-31de0f17cc34?w=600',
    5,
    'both',
    '{"open": "12:00", "close": "00:00", "days": ["Everyday"]}'::jsonb,
    null,
    null,
    'approved',
    'seed',
    4.70,
    180
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 3. Link Dishes to Places via place_dishes
-- ------------------------------------------------------------------------------
insert into public.place_dishes (place_id, dish_id, price_tier, is_popular)
values
  -- Vada Pav at SAMPLE Vada Pav Stall
  ('22222222-2222-2222-2222-000000000001', '11111111-1111-1111-1111-000000000001', 1, true),
  -- Masala Dosa & Filter Coffee at SAMPLE Malleshwaram Dosa Corner
  ('22222222-2222-2222-2222-000000000002', '11111111-1111-1111-1111-000000000002', 2, true),
  ('22222222-2222-2222-2222-000000000002', '11111111-1111-1111-1111-000000000003', 1, true),
  -- Filter Coffee at SAMPLE Artisanal Coffee Roastery
  ('22222222-2222-2222-2222-000000000003', '11111111-1111-1111-1111-000000000003', 3, true),
  -- Craft IPA Beer at SAMPLE Toit Style Craft Brews
  ('22222222-2222-2222-2222-000000000004', '11111111-1111-1111-1111-000000000007', 4, true),
  -- Masala Dosa & Filter Coffee at SAMPLE Heritage Tiffin Hall
  ('22222222-2222-2222-2222-000000000005', '11111111-1111-1111-1111-000000000002', 2, true),
  ('22222222-2222-2222-2222-000000000005', '11111111-1111-1111-1111-000000000003', 1, true),
  -- Hyderabadi Dum Biryani at SAMPLE Andhra Biryani House
  ('22222222-2222-2222-2222-000000000006', '11111111-1111-1111-1111-000000000004', 3, true),
  -- Death By Chocolate at SAMPLE Corner Sundae Parlour
  ('22222222-2222-2222-2222-000000000007', '11111111-1111-1111-1111-000000000006', 2, true),
  -- Steamed Momos at SAMPLE Himalayan Momos Cart
  ('22222222-2222-2222-2222-000000000008', '11111111-1111-1111-1111-000000000005', 1, true),
  -- Ginger Masala Chai at SAMPLE Express Chai & Samosa
  ('22222222-2222-2222-2222-000000000009', '11111111-1111-1111-1111-000000000010', 1, true),
  -- Neer Dosa with Fish Curry at SAMPLE Coastal Coastal Fine Dine
  ('22222222-2222-2222-2222-000000000010', '11111111-1111-1111-1111-000000000009', 5, true),
  -- All American Chicken Burger at SAMPLE Gourmet Burger Joint
  ('22222222-2222-2222-2222-000000000011', '11111111-1111-1111-1111-000000000008', 3, true),
  -- Craft IPA Beer at SAMPLE Tech Park Microbrewery
  ('22222222-2222-2222-2222-000000000012', '11111111-1111-1111-1111-000000000007', 5, true)
on conflict (place_id, dish_id) do nothing;

-- ------------------------------------------------------------------------------
-- CLEANUP INSTRUCTIONS (Commented Out)
-- To wipe all seeded sample data, uncomment and execute the following line:
-- delete from public.places where source = 'seed';
-- ------------------------------------------------------------------------------
