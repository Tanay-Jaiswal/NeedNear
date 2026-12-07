// Supabase Edge Function: turns a messy need message into a structured need with Claude.
// The Anthropic API key stays on the server (a Supabase secret), never in the browser.
//
// Secrets to set (Supabase dashboard -> Edge Functions -> Secrets, or `supabase secrets set`):
//   ANTHROPIC_API_KEY  your key from console.anthropic.com
//   CLAUDE_MODEL       optional, defaults to claude-opus-5-5
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase automatically.

import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { MAX_INPUT_CHARS, buildIntakeRequest, readIntakeResponse, validateParsedNeed } from '../_shared/intake.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'Use POST' });

  // Only signed-in coordinators may use the AI (it costs money per call).
  const supabase = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: userData } = await supabase.auth.getUser();
  if (!userData?.user) return reply(401, { error: 'Please sign in' });
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userData.user.id).single();
  if (profile?.role !== 'coordinator') return reply(403, { error: 'Only coordinators can use AI intake' });

  let body;
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: 'Body must be JSON' });
  }
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return reply(400, { error: 'Paste a message first' });
  if (text.length > MAX_INPUT_CHARS) return reply(400, { error: `Message is too long (max ${MAX_INPUT_CHARS} characters)` });
  const today = /^\d{4}-\d{2}-\d{2}$/.test(body?.today ?? '') ? body.today : new Date().toISOString().slice(0, 10);

  const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });
  let response;
  try {
    response = await client.beta.messages.create(
      buildIntakeRequest(text, today, Deno.env.get('CLAUDE_MODEL') || 'claude-opus-5-5'),
    );
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return reply(503, { error: 'AI is busy, try again in a minute or fill the form manually' });
    if (err instanceof Anthropic.APIError) return reply(502, { error: `AI service error (${err.status}). Fill the form manually.` });
    return reply(502, { error: 'Could not reach the AI service. Fill the form manually.' });
  }

  const { raw, error } = readIntakeResponse(response);
  if (error) return reply(422, { error: `${error}. Fill the form manually.` });

  const result = validateParsedNeed(raw, text);
  if (!result.ok) return reply(422, { error: `${result.error}. Fill the form manually.` });
  return reply(200, { need: result.need, warnings: result.warnings, model: response.model });
});
