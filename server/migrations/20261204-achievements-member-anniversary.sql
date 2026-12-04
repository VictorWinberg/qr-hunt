INSERT INTO achievements (name, title, icon, repeatable, score)
VALUES ('MEMBER_ANNIVERSARY', 'QR-versary!', 'fas fa-birthday-cake', 'YYYY', 10)
ON CONFLICT (name) DO NOTHING;
