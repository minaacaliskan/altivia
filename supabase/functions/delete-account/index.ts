// Edge Function: giriş yapmış kullanıcının hesabını siler (KVKK).
// Auth kullanıcısı silinince on delete cascade ile profil, favori, alarm ve aramalar da silinir.
// service_role anahtarı yalnızca burada (sunucuda) kullanılır; Supabase bu değişkenleri otomatik verir.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return new Response('Unauthorized', { status: 401 });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // Kimlik istek gövdesinden değil, doğrulanmış token'dan alınır.
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return new Response('Unauthorized', { status: 401 });

  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) return new Response('Silinemedi', { status: 500 });

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
