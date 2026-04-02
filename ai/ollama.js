// PersonaLens — Ollama AI Caller (Local)

async function callOllama(prompt, model, baseUrl) {
  const url = (baseUrl || 'http://localhost:11434') + '/api/generate';
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: model || 'llama3.1:8b',
      prompt,
      stream: false,
      format: 'json',
      options: { temperature: 0.3 }
    })
  });
  if (!res.ok) {
    if (res.status === 0 || res.status >= 500) {
      throw new Error('Ollama not running. Start with: ollama serve');
    }
    throw new Error(`Ollama error: ${res.status}`);
  }
  const data = await res.json();
  return JSON.parse(data.response);
}
