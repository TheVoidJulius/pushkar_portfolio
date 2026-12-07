-- Real screenshots for the project cards (December 2026): the live sites, and
-- for Nivaran and the Attendance Predictor the pages in their repositories.
-- KhetKaaj has nothing to show yet, so it keeps its illustration.
-- Only rows still on the old placeholder are changed, so an image set in the admin stays.
update public.projects p set image_url = v.image_url
from (values
  ('6f1c2a10-0000-4000-8000-000000000001'::uuid, '/placeholders/project-octova.svg', '/images/projects/octova.webp'),
  ('6f1c2a10-0000-4000-8000-000000000003'::uuid, '/placeholders/project-breakdsa.svg', '/images/projects/breakdsa.webp'),
  ('6f1c2a10-0000-4000-8000-000000000004'::uuid, '/placeholders/project-versus.svg', '/images/projects/versus.webp'),
  ('6f1c2a10-0000-4000-8000-000000000005'::uuid, '/placeholders/project-igris.svg', '/images/projects/igris.webp'),
  ('6f1c2a10-0000-4000-8000-000000000006'::uuid, '/placeholders/project-veloura.svg', '/images/projects/veloura.webp'),
  ('6f1c2a10-0000-4000-8000-000000000007'::uuid, '/placeholders/project-nivaran.svg', '/images/projects/nivaran.webp'),
  ('6f1c2a10-0000-4000-8000-000000000008'::uuid, '/placeholders/project-attendance.svg', '/images/projects/attendance.webp')
) as v(id, old_url, image_url)
where p.id = v.id and p.image_url = v.old_url;
