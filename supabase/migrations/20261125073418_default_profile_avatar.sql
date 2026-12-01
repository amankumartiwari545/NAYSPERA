ALTER TABLE public.profiles
  ALTER COLUMN avatar_url SET DEFAULT 'https://supabase.co';

UPDATE public.profiles
SET avatar_url = 'https://supabase.co'
WHERE avatar_url IS NULL OR trim(avatar_url) = '';
