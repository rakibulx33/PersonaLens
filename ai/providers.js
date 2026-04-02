// PersonaLens — AI Provider Configurations
// Each provider defines label, auth requirements, and available models.

const PROVIDERS = {
  ollama: {
    label: 'Ollama (Local / Free)',
    requiresKey: false,
    keyPlaceholder: '',
    urlEditable: true,
    defaultUrl: 'http://localhost:11434',
    models: [
      'llama3.1:8b',
      'mistral:7b',
      'gemma2:9b',
      'deepseek-r1:8b',
      'phi3:mini'
    ],
    testEndpoint: (url) => `${url || 'http://localhost:11434'}/api/tags`
  },
  anthropic: {
    label: 'Anthropic (Claude)',
    requiresKey: true,
    keyPlaceholder: 'sk-ant-...',
    urlEditable: false,
    models: [
      'claude-haiku-4-5-20251001',
      'claude-sonnet-4-20250514'
    ],
    testEndpoint: () => 'https://api.anthropic.com/v1/messages'
  },
  openai: {
    label: 'OpenAI (GPT)',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
    urlEditable: false,
    models: [
      'gpt-4o-mini',
      'gpt-4o'
    ],
    testEndpoint: () => 'https://api.openai.com/v1/models'
  },
  gemini: {
    label: 'Google Gemini',
    requiresKey: true,
    keyPlaceholder: 'AIza...',
    urlEditable: false,
    models: [
      'gemini-2.0-flash',
      'gemini-1.5-flash',
      'gemini-1.5-pro'
    ],
    testEndpoint: (_, key) =>
      `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`
  },
  openrouter: {
    label: 'OpenRouter',
    requiresKey: true,
    keyPlaceholder: 'sk-or-...',
    urlEditable: false,
    models: [
      'meta-llama/llama-3.1-8b-instruct:free',
      'google/gemma-2-9b-it:free',
      'mistralai/mistral-7b-instruct:free',
      'openai/gpt-4o-mini',
      'anthropic/claude-haiku'
    ],
    testEndpoint: () => 'https://openrouter.ai/api/v1/models'
  },
  groq: {
    label: 'Groq (Ultra Fast)',
    requiresKey: true,
    keyPlaceholder: 'gsk_...',
    urlEditable: false,
    models: [
      'llama-3.1-8b-instant',
      'llama-3.3-70b-versatile',
      'gemma2-9b-it',
      'mixtral-8x7b-32768'
    ],
    testEndpoint: () => 'https://api.groq.com/openai/v1/models'
  }
};
