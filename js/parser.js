(function (global) {
  'use strict';

  let idCounter = 1;
  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;
  }

  const HEADING_RE = /^(?:\d+[A-Z]?\.?\s+)?(INT\.\/EXT\.?|EXT\.\/INT\.?|INT\.?|EXT\.?|I\/E\.?|EST\.?|SCENE\s+\d+)\s*[:.\-]?\s*.+/i;
  const TRANSITION_RE = /^(FADE IN:?|FADE OUT\.?|FADE TO BLACK\.?|CUT TO:|SMASH CUT TO:|DISSOLVE TO:|MATCH CUT TO:|JUMP CUT TO:|TIME CUT:|WIPE TO:|IRIS OUT\.?|BLACKOUT\.?|END OF SCENE\.?|THE END\.?)$|^[A-Z\s]+ TO:$/;
  const PAGE_NUM_RE = /^(?:page\s*)?\d{1,3}\.?$/i;

  function looksLikeBinaryOrPdf(text) {
    if (!text) return false;
    const head = text.slice(0, 600);
    if (/%PDF-\d\.\d/i.test(head) || /\/FlateDecode|endstream|endobj/i.test(head)) return true;
    if (/^PK\x03\x04/.test(head)) return true;
    // High ratio of replacement / non-printable control characters
    const sample = text.slice(0, 2000);
    let bad = 0;
    for (let i = 0; i < sample.length; i++) {
      const code = sample.charCodeAt(i);
      if (code === 0xfffd || (code < 32 && code !== 9 && code !== 10 && code !== 13)) {
        bad++;
      }
    }
    return sample.length > 40 && bad / sample.length > 0.04;
  }

  function cleanExtractedText(rawText) {
    if (!rawText) return '';
    return rawText
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      // Common PDF ligatures & typographic glyphs
      .replace(/\ufb00/g, 'ff')
      .replace(/\ufb01/g, 'fi')
      .replace(/\ufb02/g, 'fl')
      .replace(/\ufb03/g, 'ffi')
      .replace(/\ufb04/g, 'ffl')
      .replace(/\u00a0/g, ' ')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/\u2013/g, '-')
      .replace(/\u2014/g, '—')
      .replace(/\u2026/g, '...')
      // Remove stray control characters except tab/newline
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/g, '')
      // Rejoin words split across lines by hyphenation ("run-\nning" -> "running")
      .replace(/([A-Za-z])-\n([a-z])/g, '$1$2')
      // Collapse excessive spaces inside each line
      .split('\n')
      .map((line) => line.replace(/[ \t]{2,}/g, ' ').trimEnd())
      .filter((line) => {
        const t = line.trim();
        if (PAGE_NUM_RE.test(t) && t.length <= 8) return false;
        return true;
      })
      .join('\n')
      .replace(/\n{4,}/g, '\n\n\n')
      .trim();
  }

  function isLikelyCharacter(line, nextLine) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.length > 36) return false;
    if (HEADING_RE.test(trimmed) || TRANSITION_RE.test(trimmed)) return false;
    if (/^[0-9.\-:#*]+$/.test(trimmed)) return false;
    // Also support "NAME:" prefix style handled separately
    const stripped = trimmed.replace(/\s*\((V\.O\.|O\.S\.|O\.C\.|CONT'D|CONTD|PRE-LAP|FILTERED|OFF|VOICE OVER)\)\s*/gi, '').trim();
    if (!stripped || stripped.length < 2) return false;
    const isAllCaps = stripped === stripped.toUpperCase() && /[A-Z]/.test(stripped) && /^[A-Z0-9\s.'"\-]+$/.test(stripped);
    if (!isAllCaps) return false;
    // Avoid mistaking single short uppercase labels like "ACT I" or "PART 1" or "SCENE 2"
    if (/^(ACT|PART|CHAPTER|TITLE|BY|WRITTEN BY|DRAFT|COPYRIGHT|CONTINUED|MORE)\b/.test(stripped)) return false;
    if (/[!?.,]$/.test(stripped) && !/\.$/.test(stripped)) return false;
    // Require next line to look like dialogue/parenthetical
    const next = (nextLine || '').trim();
    if (!next) return false;
    if (HEADING_RE.test(next) || TRANSITION_RE.test(next)) return false;
    return true;
  }

  function parseScreenplay(rawText) {
    const text = cleanExtractedText(rawText);
    if (!text) {
      return [
        {
          id: uid('sc'),
          blocks: [
            { id: uid('bl'), type: 'heading', text: 'INT. SCENE 1 - DAY' },
            { id: uid('bl'), type: 'action', text: '' }
          ]
        }
      ];
    }

    const lines = text.split('\n');
    const scenes = [];
    let currentScene = null;
    let expectDialogue = false;

    const ensureScene = (headingText) => {
      if (!currentScene) {
        currentScene = {
          id: uid('sc'),
          blocks: [
            { id: uid('bl'), type: 'heading', text: headingText ? headingText.toUpperCase() : 'SCENE 1' }
          ]
        };
        scenes.push(currentScene);
      }
    };

    const hasHeadings = lines.some((l) => HEADING_RE.test(l.trim()));
    if (!hasHeadings) {
      // Plain story / dialogue script format ("NAME: dialogue" or paragraphs)
      const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
      const targetGroup = paragraphs.length > 10 ? 3 : paragraphs.length > 5 ? 2 : 1;
      for (let i = 0; i < paragraphs.length; i += targetGroup) {
        const chunk = paragraphs.slice(i, i + targetGroup);
        const sceneNum = Math.floor(i / targetGroup) + 1;
        const blocks = [
          { id: uid('bl'), type: 'heading', text: `SCENE ${sceneNum}` }
        ];
        chunk.forEach((p) => {
          const pLines = p.split('\n').map((l) => l.trim()).filter(Boolean);
          let hasDialoguePattern = pLines.some((l) => /^[A-Z][A-Za-z\s.'\-]{1,24}:\s+.+/.test(l));
          if (hasDialoguePattern) {
            pLines.forEach((l) => {
              const m = l.match(/^([A-Z][A-Za-z\s.'\-]{1,24}):\s*(.+)$/);
              if (m) {
                blocks.push({ id: uid('bl'), type: 'character', text: m[1].toUpperCase().trim() });
                blocks.push({ id: uid('bl'), type: 'dialogue', text: m[2].replace(/^["']|["']$/g, '').trim() });
              } else {
                blocks.push({ id: uid('bl'), type: 'action', text: l });
              }
            });
          } else {
            // Check single-line uppercase character cue inside chunk
            let localExpect = false;
            for (let k = 0; k < pLines.length; k++) {
              const cur = pLines[k];
              const nxt = pLines[k + 1] || '';
              if (isLikelyCharacter(cur, nxt)) {
                blocks.push({ id: uid('bl'), type: 'character', text: cur.toUpperCase() });
                localExpect = true;
              } else if (localExpect && /^\(.+\)$/.test(cur)) {
                blocks.push({ id: uid('bl'), type: 'parenthetical', text: cur });
              } else if (localExpect) {
                const prev = blocks[blocks.length - 1];
                if (prev && prev.type === 'dialogue') prev.text += ' ' + cur;
                else blocks.push({ id: uid('bl'), type: 'dialogue', text: cur });
              } else {
                const prev = blocks[blocks.length - 1];
                if (prev && prev.type === 'action') prev.text += ' ' + cur;
                else blocks.push({ id: uid('bl'), type: 'action', text: cur });
              }
            }
          }
        });
        scenes.push({ id: uid('sc'), blocks });
      }
      return scenes.length ? scenes : parseScreenplay('');
    }

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      const next = lines[i + 1] ? lines[i + 1].trim() : '';

      if (!trimmed) {
        expectDialogue = false;
        continue;
      }

      if (HEADING_RE.test(trimmed)) {
        const cleanHead = trimmed.replace(/^\d+[A-Z]?\.?\s+/, '').toUpperCase();
        currentScene = {
          id: uid('sc'),
          blocks: [{ id: uid('bl'), type: 'heading', text: cleanHead }]
        };
        scenes.push(currentScene);
        expectDialogue = false;
        continue;
      }

      ensureScene();

      if (TRANSITION_RE.test(trimmed)) {
        currentScene.blocks.push({ id: uid('bl'), type: 'transition', text: trimmed.toUpperCase() });
        expectDialogue = false;
        continue;
      }

      // Inline "NAME: speech" support inside screenplay scenes too
      const colonMatch = trimmed.match(/^([A-Z][A-Z\s.'\-]{1,22}):\s+(.+)$/);
      if (colonMatch && !/^(NOTE|TITLE|AUTHOR|DRAFT|FADE|CUT|INT|EXT)/.test(colonMatch[1])) {
        currentScene.blocks.push({ id: uid('bl'), type: 'character', text: colonMatch[1].trim() });
        currentScene.blocks.push({ id: uid('bl'), type: 'dialogue', text: colonMatch[2].trim() });
        expectDialogue = false;
        continue;
      }

      if (expectDialogue && /^\(.+\)$/.test(trimmed)) {
        currentScene.blocks.push({ id: uid('bl'), type: 'parenthetical', text: trimmed });
        continue;
      }

      if (isLikelyCharacter(trimmed, next)) {
        currentScene.blocks.push({ id: uid('bl'), type: 'character', text: trimmed.toUpperCase() });
        expectDialogue = true;
        continue;
      }

      if (expectDialogue) {
        const last = currentScene.blocks[currentScene.blocks.length - 1];
        if (last && last.type === 'dialogue') {
          last.text += ' ' + trimmed;
        } else {
          currentScene.blocks.push({ id: uid('bl'), type: 'dialogue', text: trimmed });
        }
        continue;
      }

      const last = currentScene.blocks[currentScene.blocks.length - 1];
      const prevRaw = i > 0 ? lines[i - 1].trim() : '';
      if (last && last.type === 'action' && prevRaw && last.text.length < 420) {
        last.text += ' ' + trimmed;
      } else {
        currentScene.blocks.push({ id: uid('bl'), type: 'action', text: trimmed });
      }
    }

    return scenes.length ? scenes : parseScreenplay('');
  }

  function toFountain(script) {
    const header = [
      `Title: ${script.title || 'UNTITLED SCRIPT'}`,
      script.genre ? `Genre: ${script.genre}` : '',
      script.logline ? `Notes: ${script.logline}` : '',
      '',
      '===',
      ''
    ];
    const body = [];
    (script.scenes || []).forEach((sc, idx) => {
      if (idx > 0) body.push('');
      (sc.blocks || []).forEach((bl) => {
        const t = (bl.text || '').trim();
        if (!t) return;
        if (bl.type === 'heading') body.push(t.toUpperCase(), '');
        else if (bl.type === 'action') body.push(t, '');
        else if (bl.type === 'character') body.push(t.toUpperCase());
        else if (bl.type === 'parenthetical') body.push(t.startsWith('(') ? t : `(${t})`);
        else if (bl.type === 'dialogue') body.push(t, '');
        else if (bl.type === 'transition') body.push(`> ${t.toUpperCase()}`, '');
      });
    });
    return header.concat(body).join('\n').trim() + '\n';
  }

  function toPlainScript(script) {
    const out = [
      (script.title || 'UNTITLED SCRIPT').toUpperCase(),
      script.logline ? `Logline: ${script.logline}` : '',
      ''
    ];
    (script.scenes || []).forEach((sc) => {
      (sc.blocks || []).forEach((bl) => {
        const t = (bl.text || '').trim();
        if (!t) return;
        switch (bl.type) {
          case 'heading': out.push('', t.toUpperCase(), ''); break;
          case 'character': out.push('', t.toUpperCase()); break;
          case 'parenthetical': out.push(t); break;
          case 'dialogue': out.push(t); break;
          case 'transition': out.push('', t.toUpperCase()); break;
          default: out.push(t, '');
        }
      });
    });
    return out.join('\n').trim() + '\n';
  }

  function getSceneHeading(scene, index) {
    const heading = (scene.blocks || []).find((b) => b.type === 'heading');
    const txt = heading && heading.text.trim();
    return txt ? txt.toUpperCase() : `SCENE ${index + 1}`;
  }

  function cleanCharacterName(raw) {
    return (raw || '')
      .toUpperCase()
      .replace(/\s*\([^)]*\)\s*/g, '')
      .replace(/[^A-Z0-9\s.'\-]/g, '')
      .trim();
  }

  global.WriterAI = global.WriterAI || {};
  global.WriterAI.Parser = {
    uid,
    looksLikeBinaryOrPdf,
    cleanExtractedText,
    parseScreenplay,
    toFountain,
    toPlainScript,
    getSceneHeading,
    cleanCharacterName
  };
})(window);
