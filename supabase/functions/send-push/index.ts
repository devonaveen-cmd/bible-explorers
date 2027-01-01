// Bible Explorers push sender — Supabase Edge Function.
// Trigger: Database Webhook on INSERT into public.notifications.
// Secrets (Supabase -> Edge Functions -> Secrets, NEVER in this repo):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...),
//   PUSH_WEBHOOK_SECRET (same value as the webhook's x-be-webhook-secret header)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
// @ts-ignore npm specifier resolved by Supabase Edge Runtime
import webpush from "npm:web-push@3.6.7";
// @ts-ignore
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// @ts-ignore Deno global in Edge Runtime
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  // @ts-ignore
  const secret = Deno.env.get("PUSH_WEBHOOK_SECRET") || "";
  if (!secret || req.headers.get("x-be-webhook-secret") !== secret) {
    return json({ error: "unauthorized" }, 401);
  }
  let payload: any;
  try { payload = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  // Database Webhook shape: { type:"INSERT", table:"notifications", record:{...} }
  // Also accepts a direct { audience, title, body, url } for manual tests.
  const rec = payload.record || payload;
  const audience = rec.audience || "students";
  const title = rec.title || "Bible Explorers";
  const body = rec.body || "New material is ready!";
  const url = rec.url || "https://devonaveen-cmd.github.io/bible-explorers/#/topics";

  // @ts-ignore
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  // @ts-ignore
  const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:devonaveen@gmail.com";
  if (!pub || !priv) return json({ error: "VAPID secrets not set" }, 500);
  webpush.setVapidDetails(subject, pub, priv);

  // @ts-ignore
  const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: subs, error } = await sb.from("push_subscriptions")
    .select("id,endpoint,p256dh,auth").in("audience", [audience, "all"]);
  if (error) return json({ error: error.message }, 500);

  let sent = 0, removed = 0, failed = 0;
  for (const s of subs || []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, url, tag: "bible-explorers-" + (rec.id || Date.now()) }),
        { TTL: 86400 },
      );
      sent++;
    } catch (e: any) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) {
        await sb.from("push_subscriptions").delete().eq("id", s.id); removed++;
      } else failed++;
    }
  }
  return json({ ok: true, audience, subscriptions: (subs || []).length, sent, removed, failed });
});
