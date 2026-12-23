(function (global) {
  'use strict';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Smart grounded story agent responding from the live evaluation report
   * (no API key required). Falls back cleanly from optional live LLM mode.
   */
  function generateLocalAgentReply(question, script, report) {
    if (!report) {
      return `<p>I haven't evaluated <strong>${esc(script?.title || 'this script')}</strong> yet. Click <strong>Analyze Screenplay</strong> above and I'll dissect conflict, flaws, lags, and give you a score &amp; decision plan!</p>`;
    }

    const q = (question || '').toLowerCase();
    const t = report.totals;
    const weakest = report.weakestScene;
    const strongest = report.strongestScene;

    // Lag / pacing / slow
    if (/lag|slow|pace|pacing|boring|dead|drag/.test(q)) {
      const deadList = (report.deadZoneRuns || []).map(([a, b]) => `<li><strong>Scenes ${a + 1}–${b + 1}</strong>: consecutive low-conflict drag zone.</li>`).join('');
      const laggiest = [...report.sceneMetrics].sort((a, b) => b.lagScore - a.lagScore).slice(0, 3);
      return `
        <p><strong>Pacing &amp; Lag Report</strong> — Avg Lag is <strong>${t.lagScore}%</strong> (Pacing score <strong>${t.pacingScore}/100</strong>).</p>
        ${deadList ? `<p>Detected Dead Zone${report.deadZoneRuns.length > 1 ? 's' : ''}:</p><ul>${deadList}</ul>` : '<p>Good news — no multi-scene Dead Zones were triggered!</p>'}
        <p>Most sluggish scenes:</p>
        <ul>${laggiest.map((m) => `<li><strong>S${m.index + 1} (${esc(m.heading)})</strong> — Lag ${m.lagScore}%, ${m.estMinutes} min, Conflict ${m.conflictScore}/100.</li>`).join('')}</ul>
        <p><em>Decision:</em> Cut calm transitions, trim speeches over 30 words, and enter S${laggiest[0].index + 1} at the exact moment tension spikes.</p>
      `;
    }

    // Conflict / weak scene / stakes
    if (/conflict|weak|tension|stake|climax|hook/.test(q)) {
      return `
        <p><strong>Conflict Analysis</strong> — Overall Conflict score is <strong>${t.conflictScore}/100</strong>.</p>
        <ul>
          <li><strong>Strongest Scene:</strong> S${strongest.index + 1} (${esc(strongest.heading)}) — Tension <strong>${strongest.tensionScore}</strong>, Conflict <strong>${strongest.conflictScore}</strong>.</li>
          <li><strong>Weakest Scene:</strong> S${weakest.index + 1} (${esc(weakest.heading)}) — Tension <strong>${weakest.tensionScore}</strong>, Conflict <strong>${weakest.conflictScore}</strong>.</li>
        </ul>
        <p><em>How to upgrade S${weakest.index + 1}:</em> Give the protagonist a concrete deadline, block them with an opposing goal, and end on a reversal or painful choice.</p>
      `;
    }

    // Flaws / fix / top 3 / rewrite
    if (/flaw|fix|problem|issue|wrong|mistake|rewrite|top|improve/.test(q)) {
      const top = report.issues.slice(0, 3);
      if (!top.length) {
        return `<p>Zero major flaws flagged! Your draft sits at <strong>${report.overallScore}/100 (${report.grade})</strong>. Focus on elevating subtext and visual flair for an A+ polish.</p>`;
      }
      return `
        <p><strong>Top ${top.length} Rewrite Decisions</strong> to push your score higher (potential <strong>+${top.reduce((s, i) => s + i.scoreLift, 0)} pts</strong>):</p>
        <ul>${top.map((i) => `<li><strong>[S${i.sceneIndex + 1}] ${esc(i.title)}</strong> (+${i.scoreLift} pts)<br><span style="color:var(--text-secondary)">${esc(i.fix)}</span></li>`).join('')}</ul>
      `;
    }

    // Character / dialogue
    if (/character|dialogue|talk|voice|protagonist|lead/.test(q)) {
      const chars = report.characters.slice(0, 4);
      return `
        <p><strong>Dialogue &amp; Character Balance</strong> — Dialogue makes up <strong>${t.dialoguePct}%</strong> of your script (sweet spot: 45–70%). Dialogue score: <strong>${report.dimensions.find((d) => d.key === 'dialogue')?.value}/100</strong>.</p>
        <ul>${chars.map((c) => `<li><strong>${esc(c.name)}</strong>: ${c.sharePct}% of spoken words (${c.lines} lines, ${c.conflictHits} tension beats).</li>`).join('')}</ul>
        <p><em>Tip:</em> If one character dominates over 55% or exposition dumps appear, redistribute secrets across opposing voices.</p>
      `;
    }

    // Score / summary / verdict / greenlight
    if (/score|grade|good|strong|ready|verdict|summary|rate/.test(q)) {
      return `
        <p><strong>Verdict: ${report.overallScore}/100 (${report.grade}) — ${esc(report.verdict.label)}</strong></p>
        <p>${esc(report.summary)}</p>
        <ul>
          <li>Conflict: <strong>${t.conflictScore}/100</strong></li>
          <li>Pacing: <strong>${t.pacingScore}/100</strong> (Lag ${t.lagScore}%)</li>
          <li>Flaws: <strong>${t.flawCount}</strong> · Critical: <strong>${t.criticalCount}</strong></li>
        </ul>
        <p><em>Recommended Decision:</em> ${esc(report.verdict.action)}</p>
      `;
    }

    // Twist / midpoint / idea
    if (/twist|midpoint|idea|escalat|better/.test(q)) {
      const midIdx = Math.floor(report.sceneMetrics.length / 2);
      const mid = report.sceneMetrics[midIdx];
      return `
        <p><strong>Escalation Idea around Midpoint (S${midIdx + 1}: ${esc(mid.heading)})</strong></p>
        <ul>
          <li><strong>False Victory → Trap:</strong> Let the hero win their immediate goal, then immediately reveal the prize was rigged or compromises someone they love.</li>
          <li><strong>Ally Betrayal:</strong> Flip the character with the second-highest scene share to withhold crucial truth for a hidden motive.</li>
          <li><strong>Cut the Clock in Half:</strong> Whatever deadline exists in Act I, cut it sharply here so every subsequent scene runs hotter.</li>
        </ul>
      `;
    }

    // Default intelligent summary
    return `
      <p>Here's a quick pulse on <strong>${esc(script.title)}</strong> (Score <strong>${report.overallScore}/100 · ${report.grade}</strong>):</p>
      <ul>
        <li>Strongest beat: <strong>S${strongest.index + 1}</strong> (Conflict ${strongest.conflictScore})</li>
        <li>Weakest beat: <strong>S${weakest.index + 1}</strong> (Conflict ${weakest.conflictScore}, Lag ${weakest.lagScore}%)</li>
        <li>Priority fix: <strong>${esc(report.issues[0]?.title || 'Polish subtext & visual beats')}</strong></li>
      </ul>
      <p>Try asking me about <em>lags</em>, <em>conflict</em>, <em>top flaws</em>, <em>dialogue balance</em>, or <em>midpoint twist ideas</em>.</p>
    `;
  }

  global.WriterAI = global.WriterAI || {};
  global.WriterAI.AgentChat = { generateLocalAgentReply };
})(window);
