(function (global) {
  'use strict';

  const { toPlainScript } = global.WriterAI.Parser;

  /**
   * Optional live LLM Agent (Gemini API) — only invoked if the user supplies
   * their own API key in Settings. Works 100% offline without it.
   */
  async function askGeminiCritique({ apiKey, model, script, report, userQuestion }) {
    if (!apiKey || !apiKey.trim()) {
      throw new Error('No Gemini API key configured.');
    }
    const chosenModel = (model || 'gemini-2.5-flash').trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

    const screenplayText = toPlainScript(script).slice(0, 14000);
    const context = report
      ? `Local quantitative metrics:\n- Overall Score: ${report.overallScore}/100 (${report.grade})\n- Conflict: ${report.totals.conflictScore}, Lag: ${report.totals.lagScore}, Flaws: ${report.totals.flawCount}\n- Dead Zones: ${report.totals.deadZoneCount}\n- Top issues: ${report.issues.slice(0, 5).map((i) => `[S${i.sceneIndex + 1}] ${i.title}`).join('; ')}`
      : 'No local report yet.';

    const genresText = Array.isArray(script.genres) ? script.genres.join(' / ') : (script.genre || 'Drama');
    const prompt = userQuestion
      ? `You are WRITER AI, a visionary film director and story doctor evaluating a ${genresText} ${script.category || 'short film'}. Don't just read the words — mentally STAGE and IMAGINE each scene (camera framing, lighting mood, actor blocking, silence, subtext, ironic contrast, and what the audience actually feels watching it). Answer concisely with scene numbers and practical advice.\n\n${context}\n\nSCRIPT:\n${screenplayText}\n\nUSER QUESTION: ${userQuestion}`
      : `You are WRITER AI, a visionary director & story evaluator reviewing a ${genresText} ${script.category || 'short film'}. Mentally visualize the scenes (lighting, silence, blocking, emotional contrast, subtext) rather than judging format. Give 5 sharp bullets: (1) Overall Conflict & Multi-Genre Blend, (2) Imagined Visual/Emotional Strength, (3) Biggest Story Flaw, (4) Slowest Part/Lag, (5) #1 Rewrite to elevate the film.\n\n${context}\n\nSCRIPT:\n${screenplayText}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.45, maxOutputTokens: 700 }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`API Error ${res.status}: ${errText.slice(0, 180)}`);
    }

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!reply) throw new Error('Empty response from model.');
    return reply;
  }

  global.WriterAI = global.WriterAI || {};
  global.WriterAI.LLMAgent = { askGeminiCritique };
})(window);
