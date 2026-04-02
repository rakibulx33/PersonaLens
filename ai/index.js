// PersonaLens — Universal AI Caller
// Routes to the correct provider based on chrome.storage.sync settings.

async function callAI(prompt) {
  const s = await chrome.storage.sync.get([
    'provider', 'model', 'apiKey', 'ollamaUrl'
  ]);

  if (!s.provider) {
    throw new Error('NO_PROVIDER');
  }

  const provider = s.provider;
  const model = s.model;
  const key = s.apiKey;

  switch (provider) {
    case 'ollama':
      return callOllama(prompt, model, s.ollamaUrl);
    case 'anthropic':
      return callAnthropic(prompt, model, key);
    case 'openai':
      return callOpenAI(prompt, model, key);
    case 'gemini':
      return callGemini(prompt, model, key);
    case 'openrouter':
      return callOpenRouter(prompt, model, key);
    case 'groq':
      return callGroq(prompt, model, key);
    default:
      throw new Error('Unknown provider: ' + provider);
  }
}
