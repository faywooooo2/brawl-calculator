import { createClient } from '@supabase/supabase-js';

// 使用你提供的 Supabase Project Reference ID
const SUPABASE_URL = 'https://xczcsikjdpicvevulipc.supabase.co';
// 請替換為你在 Supabase Dashboard > Settings > API 取得的 anon / public key
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhjemNzaWtqZHBpY3ZldnVsaXBjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY5NDY5MDMsImV4cCI6MjEwMjUyMjkwM30.F-Wvk9_Uz3yyd_wWZwrimvsyjHBFCVQK2Gn5_0O65wI';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);