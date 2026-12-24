insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('sprites', 'sprites', true, 1048576, array['image/webp', 'application/json']),
  ('cries', 'cries', true, 1048576, array['audio/mp4']);
