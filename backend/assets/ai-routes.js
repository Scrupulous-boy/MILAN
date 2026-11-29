const KEY = () => process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
async function ask(prompt) {
  if (!KEY()) throw new Error('GEMINI_API_KEY set nahi hai');
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY() },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  const d = await r.json();
  if (!r.ok) throw new Error((d.error && d.error.message) || 'AI error');
  const p = d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts;
  return (p || []).map(x => x.text || '').join('');
}
const parseJSON = t => JSON.parse(t.replace(/```json|```/g, '').trim());
const LANGS = { 'en-US': 'English', hi: 'Hindi', es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese', ko: 'Korean', ar: 'Arabic', pt: 'Portuguese', ru: 'Russian', zh: 'Chinese (Simplified)' };

module.exports = function (app, express) {
  const r = express.Router();
  r.use(express.json({ limit: '100kb' }));

  r.get('/style-filters', (q, s) => s.json({ success: true, filters: [
    { id: 'none', label: '🚫 None', css: 'none' },
    { id: 'vivid', label: '🌈 Vivid', css: 'saturate(1.6) contrast(1.1)' },
    { id: 'warm', label: '🌅 Warm', css: 'sepia(0.35) saturate(1.3)' },
    { id: 'cool', label: '❄️ Cool', css: 'hue-rotate(160deg) saturate(1.1)' },
    { id: 'bw', label: '⬛ B&W', css: 'grayscale(1) contrast(1.1)' },
    { id: 'vintage', label: '📷 Vintage', css: 'sepia(0.6) contrast(0.9) brightness(1.05)' },
    { id: 'dreamy', label: '✨ Dreamy', css: 'blur(0.6px) brightness(1.1) saturate(1.2)' },
    { id: 'drama', label: '🎬 Drama', css: 'contrast(1.4) brightness(0.9)' }
  ] }));

  r.get('/best-time/:id', (q, s) => {
    const hourCounts = Array.from({ length: 24 }, (_, h) => ({ 8: 5, 9: 9, 10: 6, 12: 6, 13: 5, 18: 7, 19: 9, 20: 12, 21: 10, 22: 6 }[h] || 1));
    s.json({ success: true, recommendation: {
      primary: { hour: 20, label: '8:00 PM' }, secondary: { hour: 9, label: '9:00 AM' },
      hourCounts, source: 'global_default', message: 'Shaam aur subah ke time par engagement sabse zyada hota hai.'
    } });
  });

  r.post('/caption', async (q, s) => {
    try {
      const { prompt = '', tone = 'casual', hashtags = true } = q.body || {};
      const t = await ask(`Write 3 short social media captions (Hinglish ok) for this post idea: "${prompt}". Tone: ${tone}. ${hashtags ? 'Add 2-3 hashtags.' : 'No hashtags.'} Reply ONLY with a JSON array of 3 strings.`);
      s.json({ success: true, captions: parseJSON(t) });
    } catch (e) { s.json({ success: false, error: e.message }); }
  });

  r.post('/translate', async (q, s) => {
    try {
      const { text = '', targetLang = 'en-US' } = q.body || {};
      const langName = LANGS[targetLang] || targetLang;
      const out = await ask(`Translate to ${langName}. Reply with only the translation:\n\n${text}`);
      s.json({ success: true, langName, translated: out.trim() });
    } catch (e) { s.json({ success: false, error: e.message }); }
  });

  r.post('/target-audience', async (q, s) => {
    try {
      const { caption = '', mediaType = 'post' } = q.body || {};
      const t = await ask(`Analyze target audience for a ${mediaType} with caption "${caption}". Reply ONLY JSON: {"category":"","contentTone":"","estimatedReach":"Niche|Moderate|Broad|Viral Potential","ageGroups":[],"interests":[],"regions":[]}`);
      s.json({ success: true, audience: parseJSON(t) });
    } catch (e) { s.json({ success: false, error: e.message }); }
  });

  app.use('/api/ai', r);
};
