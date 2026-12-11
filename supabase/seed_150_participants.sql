-- supabase/seed_150_participants.sql
-- Adds participants REG-0006 through REG-0150 (total 150) with password '12345678'
-- and assigns available passports from OVT26-00001..OVT26-00180.

-- 1. Ensure passport inventory OVT26-00001 .. OVT26-00180 exists
INSERT INTO passports (passport_number, status, batch_label)
SELECT
  'OVT26-' || LPAD(i::text, 5, '0'),
  'available'::passport_inventory_status,
  'DEV-BATCH-150'
FROM generate_series(1, 180) AS i
ON CONFLICT (passport_number) DO NOTHING;

-- 2. Insert participants REG-0006 .. REG-0150 (phone = '12345678' so first login works with password '12345678')
WITH first_names AS (
  SELECT ARRAY[
    'Aditya', 'Ananya', 'Arjun', 'Athira', 'Devika', 'Fathima', 'Gokul', 'Harsha',
    'Ishan', 'Jithin', 'Kavya', 'Lakshmi', 'Meenakshi', 'Nikhil', 'Parvathy', 'Pranav',
    'Rahul', 'Reshma', 'Rithvik', 'Sandra', 'Siddharth', 'Sneha', 'Sooraj', 'Varun'
  ] AS arr
),
last_names AS (
  SELECT ARRAY[
    'Nair', 'Menon', 'Pillai', 'Kurian', 'Thomas', 'Varghese', 'Mathew', 'Jose',
    'Krishnan', 'Kumar', 'Raj', 'Babu', 'Das', 'Shenoy', 'Prakash', 'Suresh'
  ] AS arr
),
colleges AS (
  SELECT ARRAY[
    'RSET Kochi', 'CET Trivandrum', 'MEC Kochi', 'CUSAT',
    'NIT Calicut', 'GEC Thrissur', 'TKM Kollam', 'MACE Kothamangalam'
  ] AS arr
)
INSERT INTO participants (
  registration_id,
  booking_id,
  full_name,
  email,
  phone,
  phone_norm,
  college
)
SELECT
  'REG-' || LPAD(i::text, 4, '0'),
  'BK-' || (1000 + i)::text,
  fn.arr[1 + (i % array_length(fn.arr, 1))] || ' ' || ln.arr[1 + ((i * 3) % array_length(ln.arr, 1))] || ' ' || i::text,
  'participant' || i::text || '@example.edu',
  '12345678',
  '12345678',
  col.arr[1 + (i % array_length(col.arr, 1))]
FROM generate_series(6, 150) AS i
CROSS JOIN first_names fn
CROSS JOIN last_names ln
CROSS JOIN colleges col
ON CONFLICT (registration_id) DO NOTHING;

-- 3. Assign an available passport to every unassigned participant (REG-0006..REG-0150)
DO $$
DECLARE
  v_part RECORD;
  v_passport TEXT;
BEGIN
  FOR v_part IN
    SELECT id, registration_id
    FROM participants
    WHERE current_passport IS NULL
    ORDER BY registration_id ASC
  LOOP
    SELECT passport_number INTO v_passport
    FROM passports
    WHERE status = 'available'
    ORDER BY passport_number ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED;

    EXIT WHEN v_passport IS NULL;

    INSERT INTO passport_assignments (participant_id, passport_number, status)
    VALUES (v_part.id, v_passport, 'active');

    UPDATE passports
    SET status = 'assigned', updated_at = NOW()
    WHERE passport_number = v_passport;

    UPDATE participants
    SET current_passport = v_passport, updated_at = NOW()
    WHERE id = v_part.id;
  END LOOP;
END $$;
