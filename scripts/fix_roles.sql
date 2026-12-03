-- Fix roles script for Celine Shop
-- Finds users with roles not accepted by the API enum and maps known invalid roles to valid ones.

-- Show offending rows first
SELECT id, email, role, created_at FROM users WHERE role NOT IN ('owner','manager','employee');

-- Map legacy 'admin' role to 'owner'
UPDATE users SET role = 'owner' WHERE role = 'admin';

-- If there are any other unexpected roles, you can map them here. Example:
-- UPDATE users SET role = 'employee' WHERE role IS NULL OR role = '';

-- Show results after the fix
SELECT id, email, role, created_at FROM users WHERE email ILIKE '%admin%';

-- Summary count of roles
SELECT role, count(*) FROM users GROUP BY role ORDER BY count DESC;
