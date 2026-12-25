-- Permintaan pencarian boleh tanpa kategori: pengunjung justru tidak menemukan yang cocok.
ALTER TABLE public.sinergi_program_inquiries ALTER COLUMN category_id DROP NOT NULL;
