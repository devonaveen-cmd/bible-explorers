// Bible Explorers configuration
// ---------------------------------------------------------------
// DEMO MODE (default): leave the two Supabase values as placeholders.
// The app then works immediately on one device using localStorage.
//
// SYNC MODE: create a free Supabase project, run supabase/schema.sql,
// then paste your project URL and anon (public) key below.
// The anon key is safe to publish in a static site ONLY because
// Row Level Security (in schema.sql) limits what it can do.
// Never paste the service_role key here.
// ---------------------------------------------------------------
window.BE_CONFIG = {
  SUPABASE_URL: "https://cnogygruajkqwilipwbk.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_9_iWagNHL6qJqnV3x66hbw_w9HYjcrT",

  // Demo-mode teacher PIN (used only when Supabase is not connected).
  // Change this before sharing the link. In Supabase mode the teacher
  // signs in with the email/password account created in Supabase Auth.
  TEACHER_PIN: "2468",

  // Web Push public key (safe to publish; private key lives only in
  // Supabase Edge Function secrets — see supabase/PUSH-SETUP.md).
  VAPID_PUBLIC_KEY: "BDzvoDXv8S8h24X-isMoAayig0MIDqCdGBe1SV16zL4h2Hi1LCc0PrT4VUIEEQ3Jbbo_nhdB0JIGnmL8LzgXpx8",

  APP_NAME: "Bible Explorers",
  CLASS_NAME: "Sunday School"
};
