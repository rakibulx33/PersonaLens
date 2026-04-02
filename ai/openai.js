// PersonaLens — OpenAI-compatible caller (shared by OpenAI, Groq, OpenRouter)

async function callOpenAICompat(prompt, model, key, url) {
  if (!key) throw new Error('Invalid API key. Check settings.');
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 1024,
      messages: [
        {
          role: 'system',
          content: 'You are an expert MBTI psychologist. Return ONLY valid JSON, no markdown fences, no extra text.'
        },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (res.status === 401) throw new Error('API key rejected. Check settings.');
  if (res.status === 429) throw new Error('Too many requests. Wait a moment.');
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const data = await res.json();
  const text = data.choices[0].message.content
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();
  return JSON.parse(text);
}

// OpenAI
async function callOpenAI(prompt, model, key) {
  return callOpenAICompat(
    prompt,
    model || 'gpt-4o-mini',
    key,
    'https://api.openai.com/v1/chat/completions'
  );
}

// Groq
async function callGroq(prompt, model, key) {
  return callOpenAICompat(
    prompt,
    model || 'llama-3.1-8b-instant',
    key,
    'https://api.groq.com/openai/v1/chat/completions'
  );
}

// OpenRouter
async function callOpenRouter(prompt, model, key) {
  return callOpenAICompat(
    prompt,
    model || 'meta-llama/llama-3.1-8b-instruct:free',
    key,
    'https://openrouter.ai/api/v1/chat/completions'
  );
}
