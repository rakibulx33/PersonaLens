// PersonaLens — Prompt Builder
// Converts scraped social data into an MBTI analysis prompt.

function buildPrompt(data) {
  const content = [
    data.bio,
    data.about,
    ...(data.posts || []),
    ...(data.comments || [])
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 3500);

  const wordCount = content.split(/\s+/).filter(Boolean).length;
  let qualityHint = 'limited';
  if (wordCount > 500) qualityHint = 'rich';
  else if (wordCount > 150) qualityHint = 'moderate';

  return `You are an expert MBTI psychologist and personality analyst.
Analyze this ${data.platform || 'social media'} user's personality based on their publicly visible content.

Name: ${data.name || 'Unknown'}
Bio: ${data.bio || 'Not provided'}
${data.location ? 'Location: ' + data.location : ''}
${data.followers ? 'Followers: ' + data.followers : ''}

--- BEGIN CONTENT ---
${content}
--- END CONTENT ---

Data quality: ${qualityHint} (~${wordCount} words collected)

Return ONLY this JSON structure, no markdown fences, no extra text:
{
  "mbti": "XXXX",
  "confidence": 85,
  "scores": {
    "EI": { "value": 72, "label": "Extraverted" },
    "NS": { "value": 65, "label": "Intuitive" },
    "TF": { "value": 80, "label": "Thinking" },
    "JP": { "value": 70, "label": "Judging" }
  },
  "summary": "2-3 sentence personality overview based on evidence",
  "evidence": [
    "Specific observation from their content showing E/I preference",
    "Specific observation showing N/S preference",
    "Specific observation showing T/F preference"
  ],
  "strengths": ["strength1", "strength2", "strength3"],
  "blind_spots": ["weakness1", "weakness2"],
  "communication_style": "Brief description of how they write and communicate",
  "famous_match": "Famous person with same MBTI type",
  "data_quality": "${qualityHint}"
}`;
}
