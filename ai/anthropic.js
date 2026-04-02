// PersonaLens — Anthropic (Claude) AI Caller

async function callAnthropic(prompt, model, key) {
  if (!key) throw new Error('Invalid API key. Check settings.');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: model || 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      system: 'You are an expert MBTI psychologist. Return ONLY valid JSON, no markdown fences, no extra text.',
      messages: [{ role: 'user', content: prompt }]
    })
  });
  if (res.status === 401) throw new Error('API key rejected. Check settings.');
  if (res.status === 429) throw new Error('Too many requests. Wait a moment.');
  if (!res.ok) throw new Error(`Anthropic error: ${res.status}`);
  const data = await res.json();
  return JSON.parse(data.content[0].text);
}
