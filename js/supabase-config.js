// js/supabase-config.js
window.SUPABASE_URL = "https://wockbegiiacqppntqymb.supabase.co";
window.SUPABASE_ANON_KEY = "sb_publishable_W5JVhmOV9WJh3AHoAy89mg_4oo7eH1Q";

window.supabaseClient = window.supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_ANON_KEY
);