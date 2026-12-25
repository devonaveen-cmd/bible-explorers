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
  SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
  SUPABASE_ANON_KEY: "YOUR-ANON-PUBLIC-KEY",

  // Demo-mode teacher PIN (used only when Supabase is not connected).
  // Change this before sharing the link. In Supabase mode the teacher
  // signs in with the email/password account created in Supabase Auth.
  TEACHER_PIN: "2468",

  APP_NAME: "Bible Explorers",
  CLASS_NAME: "Sunday School"
};
