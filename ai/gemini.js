// PersonaLens — Google Gemini AI Caller

async function callGemini(prompt, model, key) {
  if (!key) throw new Error('Invalid API key. Check settings.');
  const modelName = model || 'gemini-2.0-flash';
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1024
      }
    })
  });
  if (res.status === 400) throw new Error('API key rejected. Check settings.');
  if (res.status === 429) throw new Error('Too many requests. Wait a moment.');
  if (!res.ok) throw new Error(`Gemini error: ${res.status}`);
  const data = await res.json();
  const text = data.candidates[0].content.parts[0].text
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();
  return JSON.parse(text);
}
