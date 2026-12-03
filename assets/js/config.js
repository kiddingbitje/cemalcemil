/* Isi dua nilai ini dari Supabase: Project Settings → API (atau Connect).
   - SUPABASE_URL: Project URL, contoh https://abcdefgh.supabase.co
   - SUPABASE_ANON_KEY: kunci "anon public" / "publishable".
   Kunci anon memang aman dipasang di website karena tabel dilindungi Row Level Security (lihat supabase/schema.sql).
   JANGAN pernah memasang kunci "service_role" / "secret" di sini.
   Selama kosong, website berjalan dalam mode demo (ulasan hanya tersimpan di browser). */
window.CC_CONFIG = {
  SUPABASE_URL: 'https://rtkzcpfsmyxqdoyxfbkc.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_wmqswZgsNBeJSmnDOD110w_jm6F5GWU'
};
