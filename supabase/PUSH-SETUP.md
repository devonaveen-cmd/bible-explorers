# Phone push alerts — one-time setup (Devona, ~10 minutes)

Client side is already deployed (v48): **Allow notifications** button on
Home / Me / Alerts, service-worker push handler, VAPID public key in
`config.js`. Push will not actually send until these server steps are done.
Do them once, in order. Never paste the VAPID **private** key or the
service_role key into the app, GitHub, or chat.

## 1. Create the subscriptions table (SQL)
Supabase dashboard → your project → **SQL Editor** → New query → paste the
whole of `supabase/migrations/20270101_push_subscriptions.sql` → **Run**.
Expect “Success”. (Safe to re-run.)

## 2. Create the sender Edge Function
Supabase → **Edge Functions** → **Deploy a new function** → name it exactly
`send-push` → replace the editor contents with
`supabase/functions/send-push/index.ts` → **Deploy**.
If asked about JWT verification for this function, turn **Verify JWT OFF**
(the function checks its own webhook secret header instead).

## 3. Add secrets
Supabase → **Edge Functions** → **Secrets** (or Project Settings → Edge
Functions) → add:
- `VAPID_PUBLIC_KEY` = the public key already in `config.js`
- `VAPID_PRIVATE_KEY` = the private key xade gives you privately
  (stored outside the repo; ask xade for it in a private way, paste only here)
- `VAPID_SUBJECT` = `mailto:devonaveen@gmail.com`
- `PUSH_WEBHOOK_SECRET` = invent a long random password, e.g. 30+ characters.
  You will paste the same value again in step 4.

## 4. Database Webhook (fires the sender on every new alert)
Supabase → **Database** → **Webhooks** → **Create a new webhook**:
- Name: `send-push-on-notification`
- Table: `public.notifications`, Events: **Insert** only
- Type: **HTTP Request**, Method: **POST**
- URL: `https://cnogygruajkqwilipwbk.supabase.co/functions/v1/send-push`
- HTTP Headers: add `x-be-webhook-secret` = the same secret from step 3,
  and `Content-Type` = `application/json`
- Save.

## 5. Test (each phone, once)
1. Open https://devonaveen-cmd.github.io/bible-explorers/ and reopen once
   so v48 loads. **iPhone:** Share → Add to Home Screen first, then open
   the app from the home-screen icon (iOS only allows push for installed
   apps, iOS 16.4+). Android: install or use Chrome.
2. Tap **Allow notifications** on Home and allow.
3. Teacher publishes a topic (or inserts a students notification) →
   phones that allowed it get a real notification even with the app closed.
   Tapping it opens Topics.

Notes: anyone who never taps Allow gets in-app bell alerts only.
Dead subscriptions (404/410) are auto-deleted by the sender.
