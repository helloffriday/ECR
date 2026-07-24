// Replace these with your actual Supabase project values
// Project Settings → API in your Supabase dashboard
const SUPABASE_URL = "https://uraigqfilznqhnhuaqbb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_jx8LIsu-0Ed38HiraIKWQQ_arFxMRCp";

const { createClient } = supabase;
const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
