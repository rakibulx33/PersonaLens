// PersonaLens — Prompt Builder (Accuracy-Enhanced)
// Builds weighted content with priority tags and structured MBTI dimension prompt.

// ─── Word Counter ────────────────────────────────────
function countWords(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

// ─── Weighted Content Builder ────────────────────────
// Priority 1: [REPLY] comments/replies (most authentic)
// Priority 2: [BIO] bio text (self-description)
// Priority 3: [POST] long posts 20+ words (original thought)
// Priority 4: [SHORT] short posts (filler, use if scarce)
function buildWeightedContent(data) {
  const comments = (data.comments || []).filter(Boolean);
  const bio = (data.bio || '').trim();
  const about = (data.about || '').trim();
  const allPosts = (data.posts || []).filter(Boolean);

  // Separate long posts (20+ words) from short posts
  const longPosts = allPosts.filter(p => p.split(' ').length >= 20);
  const shortPosts = allPosts.filter(p => p.split(' ').length < 20);

  const weighted = [
    ...comments.map(t => `[REPLY] ${t}`),
    bio ? `[BIO] ${bio}` : '',
    about ? `[BIO] ${about}` : '',
    ...longPosts.map(t => `[POST] ${t}`),
    ...shortPosts.map(t => `[SHORT] ${t}`)
  ].filter(Boolean).join('\n\n').slice(0, 4000);

  return weighted;
}

// ─── Data Validator ──────────────────────────────────
function validateData(data) {
  const content = buildWeightedContent(data);
  const words = countWords(content);

  if (words < 50) return {
    valid: false,
    reason: 'Not enough public content found (' + words + ' words). ' +
      'Try scrolling the page manually first ' +
      'or increase scroll depth in settings.'
  };

  return { valid: true, words };
}

// ─── Structured MBTI Prompt ──────────────────────────
function buildPrompt(data) {
  const content = buildWeightedContent(data);
  const wordCount = countWords(content);

  return `You are an expert MBTI psychologist with deep experience in behavioral text analysis.
Analyze the ${data.platform} content below and determine this person's MBTI personality type.

DIMENSION DETECTION GUIDE:
───────────────────────────
E vs I — how they engage socially:
  E signals: starts topics, uses "we/us/everyone",
    talks about people and events, high post volume,
    energetic tone, seeks external validation
  I signals: reflective writing, uses "I think/feel",
    selective sharing, longer thoughtful posts,
    depth over breadth, self-sufficient tone

N vs S — how they process information:
  N signals: abstract language, future-focused,
    theories and patterns, metaphors, "what if",
    big picture, imaginative, connects concepts
  S signals: specific details, past/present focus,
    practical advice, step-by-step, concrete facts,
    "what actually happened", experience-based

T vs F — how they make decisions:
  T signals: logical arguments, objective tone,
    debates with facts, critiques systems not people,
    efficiency-focused, direct and blunt, skeptical
  F signals: emotional language, mentions feelings,
    considers impact on people, harmony-seeking,
    personal values driven, "I feel/believe/care"

J vs P — how they structure their life:
  J signals: organized writing, decisive language,
    clear plans, dislikes ambiguity, "should/must/will",
    deadline-aware, wraps up topics cleanly
  P signals: open-ended, explores multiple options,
    "maybe/perhaps/might", spontaneous tone,
    tangents and topic changes, anti-routine

CRITICAL ANALYSIS RULES:
─────────────────────────
- Judge by HOW they write, NOT what topic
- Require minimum 3 clear signals per dimension
- [REPLY] tagged content is most reliable
- [BIO] content shows self-image, use carefully
- If a dimension is genuinely unclear → score 50/50
  and lower overall confidence
- Never force a confident type on weak data
- data_quality: rich=500+ words, moderate=150-500, limited=50-150

CONTENT TO ANALYZE (${wordCount} words):
${data.platform} · ${data.name || 'Unknown'}
─────────────────────────────────────────
${content}
─────────────────────────────────────────

Return ONLY this JSON, zero markdown, nothing else:
{
  "mbti": "ENTJ",
  "confidence": 85,
  "scores": {
    "EI": { "value": 72, "label": "Extraverted" },
    "NS": { "value": 65, "label": "Intuitive" },
    "TF": { "value": 80, "label": "Thinking" },
    "JP": { "value": 70, "label": "Judging" }
  },
  "summary": "2-3 sentence personality overview",
  "evidence": [
    "Specific quote or pattern showing E/I",
    "Specific quote or pattern showing N/S",
    "Specific quote or pattern showing T/F",
    "Specific quote or pattern showing J/P"
  ],
  "strengths": ["s1", "s2", "s3"],
  "blind_spots": ["w1", "w2"],
  "communication_style": "how they write/talk",
  "famous_match": "Famous person with same type",
  "alternative_type": "ENTP",
  "alternative_reason": "if J/P was borderline",
  "data_quality": "rich | moderate | limited"
}`;
}
