UPDATE page_sections
SET content = content || '{"media_type":"carousel"}'::jsonb,
    updated_at = NOW()
WHERE page = 'home' AND type = 'hero';