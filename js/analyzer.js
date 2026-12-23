(function (global) {
  'use strict';

  const { getSceneHeading, cleanCharacterName } = global.WriterAI.Parser;
  const {
    GENRE_PROFILES,
    getCategory,
    getBlendedGenreProfile,
    normalizeGenres,
    findProfileKey
  } = global.WriterAI.Categories;

  // Universal dramatic friction cues (works across ANY genre, subtext, or writing style!)
  const CORE_CONFLICT_TERMS = [
    'no', 'not', 'don\'t', 'dont', 'can\'t', 'cant', 'won\'t', 'wont', 'never', 'stop', 'wait',
    'why', 'what', 'but', 'refuse', 'refuses', 'liar', 'lied', 'lie', 'lies', 'betray', 'betrayed',
    'threat', 'threaten', 'danger', 'wrong', 'fight', 'argue', 'argues', 'argument', 'yell', 'shout',
    'scream', 'anger', 'angry', 'furious', 'hate', 'jealous', 'secret', 'secrets', 'hide', 'hides',
    'hidden', 'afraid', 'fear', 'scared', 'panic', 'trapped', 'trap', 'escape', 'lose', 'lost',
    'fail', 'failed', 'hurt', 'pain', 'broken', 'break', 'breaks', 'cry', 'cries', 'tears', 'sob',
    'guilt', 'regret', 'blame', 'accuse', 'force', 'forced', 'demand', 'deny', 'reject', 'against',
    'impossible', 'deadline', 'countdown', 'late', 'too late', 'hurry', 'urgent', 'decide',
    'decision', 'choice', 'dilemma', 'cost', 'sacrifice', 'risk', 'problem', 'conflict', 'tension',
    'rival', 'enemy', 'block', 'blocked', 'locked', 'snatch', 'slam', 'slams', 'crash', 'shatter',
    'destroy', 'expose', 'confess', 'warning', 'alarm', 'struggle', 'crisis', 'disappear', 'missing',
    'alone', 'abandon', 'goodbye', 'leave', 'leaving', 'must', 'need', 'desperate', 'shock',
    'shocked', 'stunned', 'silence', 'freeze', 'stares', 'stare', 'sorry', 'forgive', 'promise',
    'please', 'enough', 'listen', 'tell', 'truth', 'remember', 'forget'
  ];

  const REVERSAL_TERMS = [
    'but', 'however', 'except', 'until', 'wait', 'suddenly', 'instead', 'actually', 'yet',
    'too late', 'realizes', 'realize', 'turns out', 'unless', 'finally', 'unexpected', 'shocking',
    'twist', 'truth is', 'discovers', 'finds out', 'reveals', 'revealed', 'catches', 'caught',
    'slips', 'changes', 'flips', 'breaks', 'stops', 'walks away', 'steps in', 'interrupted',
    'then', 'silence', 'quiet'
  ];

  const STAKES_TERMS = [
    'life', 'lives', 'family', 'love', 'heart', 'home', 'future', 'dream', 'dreams', 'truth',
    'trust', 'freedom', 'money', 'job', 'career', 'reputation', 'honor', 'promise', 'friendship',
    'relationship', 'marriage', 'child', 'kid', 'daughter', 'son', 'mother', 'father', 'mom', 'dad',
    'brother', 'sister', 'birthday', 'memory', 'everything', 'nothing', 'alone', 'save', 'protect',
    'lose', 'loss', 'forever', 'chance', 'community', 'people', 'world', 'survival', 'justice',
    'hope', 'evidence', 'proof', 'secret', 'health', 'time', 'years', 'deadline', 'before', 'today',
    'tomorrow', 'night', 'house', 'wedding', 'death', 'dead', 'live', 'die', 'happy', 'pain'
  ];

  const EXPOSITION_MARKERS = [
    'as you know', 'used to', 'which is why', 'years ago', 'back in', 'remember when',
    'started auditing', 'going back', 'before the', 'the reason is', 'to explain', 'you see,',
    'let me tell you about', 'when we were kids', 'nothing unusual jumped out'
  ];

  const PASSIVE_TERMS = [
    'sits', 'sit', 'sitting', 'waits', 'waiting', 'watches', 'watching', 'slowly', 'lazily',
    'lukewarm', 'beige', 'maybe', 'probably', 'i guess', 'pretty nice', 'pretty good',
    'fair enough', 'sure thing', 'whatever', 'eventually'
  ];

  const SMALL_TALK_TERMS = [
    'weather', 'forecast', 'humidity', 'lawnmower', 'gutters', 'dehumidifier', 'drying rack',
    'another cup', 'water is fine', 'gardening', 'pretty good show', 'interesting stuff',
    'drive safe', 'traffic picks up', 'elevator jazz'
  ];

  const ACTIVE_VERBS = [
    'slams', 'rips', 'snatches', 'grabs', 'climbs', 'throws', 'shoves', 'runs', 'charges', 'fights',
    'blocks', 'locks', 'breaks', 'forces', 'challenges', 'exposes', 'steals', 'smashes', 'pushes',
    'pulls', 'jumps', 'dives', 'confronts', 'refuses', 'decides', 'reveals', 'confesses', 'saves',
    'protects', 'changes', 'discovers', 'walks', 'stands', 'speaks', 'chooses', 'opens', 'closes',
    'turns', 'leaves', 'enters', 'looks', 'drops', 'holds', 'gives', 'takes', 'hugs', 'laughs', 'smiles'
  ];

  const DOC_THESIS_TERMS = [
    'why', 'how', 'question', 'truth', 'history', 'years', 'percent', '%', 'report', 'study',
    'evidence', 'witness', 'voice', 'people', 'community', 'change', 'impact', 'system',
    'problem', 'crisis', 'reality', 'behind', 'hidden', 'reveal', 'discovered', 'survive',
    'forgotten', 'movement', 'rights', 'economy', 'health', 'nature', 'earth', 'interview',
    'archive', 'narrator', 'footage', 'b-roll', 'statistics', 'research', 'society'
  ];

  const AD_CTA_TERMS = [
    'discover', 'try', 'get', 'start', 'join', 'buy', 'shop', 'visit', 'download', 'order',
    'switch', 'choose', 'upgrade', 'today', 'free', 'new', 'introducing', 'tagline', 'logo',
    'slogan', 'brand', 'website', 'link', 'offer', 'discount', 'packshot', 'voiceover',
    'endcard', 'product', 'solution', 'limited time', 'free trial', 'cta', 'now', 'better'
  ];

  const PILOT_HOOK_TERMS = [
    'mystery', 'secret', 'first time', 'welcome', 'world', 'rules', 'case', 'mission', 'who',
    'vanished', 'disappeared', 'returns', 'new town', 'new job', 'dead', 'body', 'signal', 'note',
    'message', 'phone', 'knock', 'arrives', 'stranger', 'promise', 'rule', 'never go',
    'something wrong', 'next', 'tomorrow', 'beginning', 'cliffhanger', 'episode', 'teaser'
  ];

  const SENSORY_VISUAL_TERMS = [
    'light', 'lights', 'shadow', 'shadows', 'dark', 'darkness', 'bright', 'glow', 'glows', 'glowing',
    'neon', 'candle', 'candles', 'smoke', 'fog', 'rain', 'storm', 'wind', 'sun', 'moon', 'night', 'dawn',
    'door', 'window', 'glass', 'mirror', 'table', 'chair', 'floor', 'wall', 'street', 'room', 'car',
    'eyes', 'stare', 'stares', 'glance', 'glances', 'blink', 'hands', 'hand', 'fingers', 'face', 'jaw',
    'smile', 'smiles', 'smirk', 'frown', 'tremble', 'trembles', 'sweat', 'breath', 'breathing', 'sigh',
    'blood', 'tear', 'tears', 'cup', 'plate', 'cake', 'knife', 'phone', 'screen', 'ring', 'crowd',
    'empty', 'alone', 'close', 'steps', 'walks', 'turns', 'sits', 'stands', 'freeze', 'freezes',
    'red', 'blue', 'white', 'black', 'gold', 'orange', 'cold', 'warm', 'hot', 'wet', 'broken', 'cracked'
  ];

  const SENSORY_AUDIO_TERMS = [
    'silence', 'silent', 'quiet', 'whisper', 'whispers', 'scream', 'screams', 'laugh', 'laughs', 'chuckle',
    'music', 'song', 'singing', 'alarm', 'buzz', 'ring', 'rings', 'knock', 'bang', 'slam', 'slams',
    'crash', 'shatter', 'tick', 'ticks', 'clock', 'heartbeat', 'footsteps', 'siren', 'sirens', 'static',
    'voice', 'echo', 'sob', 'sobs', 'cry', 'cries', 'gasp', 'gasps', 'applause', 'cheers', 'chatter'
  ];

  const LIGHT_IRONY_TERMS = [
    'birthday', 'cake', 'candles', 'party', 'wedding', 'smile', 'smiles', 'smiling', 'polite',
    'cheers', 'toast', 'gift', 'surprise', 'balloons', 'laugh', 'laughs', 'happy', 'sunny', 'celebrate',
    'dinner', 'thank you', 'sorry', 'fine', 'lovely', 'nice', 'sweet', 'warm'
  ];

  const DARK_TENSION_TERMS = [
    'dead', 'death', 'body', 'kill', 'poison', 'blood', 'knife', 'gun', 'grave', 'funeral', 'lie', 'lied',
    'betray', 'threat', 'secret', 'trapped', 'danger', 'panic', 'fear', 'guilt', 'hate', 'angry', 'cruel',
    'cold', 'scream', 'hurt', 'broken', 'pain', 'grief', 'alone', 'debt', 'crime', 'ruined', 'lost', 'empty'
  ];

  function countMatches(text, lexicon) {
    const low = ' ' + (text || '').toLowerCase() + ' ';
    let count = 0;
    const matched = [];
    for (const term of lexicon) {
      if (term.includes(' ') || term === '%' || term.includes("'")) {
        if (low.includes(term)) {
          count += 1;
          matched.push(term);
        }
      } else {
        const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
        const m = low.match(re);
        if (m) {
          count += m.length;
          matched.push(term);
        }
      }
    }
    return { count, matched: Array.from(new Set(matched)) };
  }

  function countWords(str) {
    const s = (str || '').trim();
    return s ? s.split(/\s+/).length : 0;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function snippet(str, maxLen = 115) {
    const s = (str || '').replace(/\s+/g, ' ').trim();
    return s.length > maxLen ? s.slice(0, maxLen - 1) + '…' : s;
  }

  function interpolateCurve(anchors, p) {
    for (let i = 0; i < anchors.length - 1; i++) {
      const [x0, y0] = anchors[i];
      const [x1, y1] = anchors[i + 1];
      if (p >= x0 && p <= x1) {
        const t = (p - x0) / Math.max(0.0001, x1 - x0);
        return Math.round(y0 + (y1 - y0) * t);
      }
    }
    return 65;
  }

  function beatLabelForCategory(p, total, idx, cat) {
    const labels = cat.beatLabels || ['Act 1', 'Act 2', 'Act 3'];
    const pos = clamp(Math.floor(p * labels.length), 0, labels.length - 1);
    return total <= 1 ? labels[0] : labels[pos];
  }

  function scoreToGrade(s) {
    if (s >= 92) return 'A+';
    if (s >= 86) return 'A';
    if (s >= 80) return 'A-';
    if (s >= 75) return 'B+';
    if (s >= 70) return 'B';
    if (s >= 65) return 'B-';
    if (s >= 60) return 'C+';
    if (s >= 54) return 'C';
    if (s >= 48) return 'C-';
    if (s >= 40) return 'D';
    return 'F';
  }

  function scoreToVerdict(s, catName) {
    const labelSuffix = catName ? ` ${catName}` : ' Script';
    if (s >= 80) {
      return {
        label: `Strong${labelSuffix} — Ready to Polish`,
        code: 'STRONG',
        tier: 'strong',
        action: 'Fine-tune visual subtext, rhythm, and your final emotional beat.'
      };
    }
    if (s >= 66) {
      return {
        label: `Good${labelSuffix} — Needs Light Rewrite`,
        code: 'GOOD DRAFT',
        tier: 'mid',
        action: 'Sharpen your weakest scenes and push the conflict further.'
      };
    }
    if (s >= 48) {
      return {
        label: `Needs Rewrite — Clear Opportunities to Improve`,
        code: 'NEEDS REWRITE',
        tier: 'mid',
        action: 'Tighten slower scenes, shorten long lines, and heighten stakes.'
      };
    }
    return {
      label: `Major Revisions Recommended`,
      code: 'NEEDS WORK',
      tier: 'low',
      action: 'Clarify what your protagonist wants, what blocks them, and why it matters.'
    };
  }

  // Informational tone signals found in the script (never overrides or punishes user's choice!)
  function detectGenreSignals(allText, totalWords) {
    const scale = Math.max(0.55, totalWords / 110);
    const ranked = [];

    Object.entries(GENRE_PROFILES).forEach(([name, prof]) => {
      const sigHit = countMatches(allText, prof.signature || []);
      const termHit = countMatches(allText, prof.terms || []);
      const rawPoints = sigHit.count * 3.0 + termHit.count * 1.0;
      const density = rawPoints / scale;
      let score = 10 + density * 9.0 + (sigHit.count > 0 ? Math.min(18, sigHit.count * 6.5) : 0);
      if (sigHit.count === 0 && termHit.count === 0) score = 6;
      ranked.push({
        genre: name,
        score: Math.round(clamp(score, 6, 98)),
        sigHits: sigHit.count,
        termHits: termHit.count,
        rawPoints: Number(rawPoints.toFixed(1)),
        matchedTerms: Array.from(new Set([...sigHit.matched, ...termHit.matched])).slice(0, 6)
      });
    });

    ranked.sort((a, b) => (b.score - a.score) || (b.rawPoints - a.rawPoints));
    return ranked;
  }

  // Constructive genre execution feedback tailored STRICTLY to the user's chosen genre(s)
  function buildGenreTipForScene(genresList, genreProfile, m, idx, totalScenes) {
    const low = genresList.join(' ').toLowerCase();
    const tips = [];
    if (/dark comedy/.test(low)) {
      if (m.conflictScore < 55) tips.push('Play a darker consequence or awkward secret against a polite, normal reaction.');
      else tips.push('Hold an extra beat of uncomfortable silence before cutting to the reaction.');
    } else if (/comedy/.test(low)) {
      if (m.exchanges < 2) tips.push('Speed up the back-and-forth timing or introduce a sharp miscommunication.');
      else tips.push('Escalate the awkward obstacle one notch higher before the punchline.');
    } else if (/horror/.test(low)) {
      tips.push('Slow the sound design and isolate the character visually before the reveal or scare.');
    } else if (/thriller/.test(low)) {
      tips.push('Add a ticking clock, hidden motive, or unanswered question exiting the scene.');
    } else if (/romance/.test(low)) {
      tips.push('Show unspoken longing through physical proximity or eye contact instead of explaining feelings.');
    } else if (/mystery/.test(low)) {
      tips.push('Plant one concrete visual clue or suspicious contradiction that deepens the puzzle.');
    } else if (/action/.test(low)) {
      tips.push('Use shorter, punchier visual lines so the reader feels the physical speed and danger.');
    } else if (/sci-fi|fantasy/.test(low)) {
      tips.push('Tie the world rule or premise directly to a personal cost for the character.');
    } else if (/commercial|ad/.test(low)) {
      tips.push(idx === 0 ? 'Land the relatable problem visually within the first 3 seconds.' : idx === totalScenes - 1 ? 'End with one unforgettable brand image and clear takeaway.' : 'Keep the pivot from problem to relief crisp and visual.');
    } else {
      tips.push(m.conflictScore < 50 ? 'Clarify what the character wants here and who or what pushes back.' : 'Let subtext and body language carry the emotion under the dialogue.');
    }
    return tips[0];
  }

  // Deep Category- & Genre-Specific Scene Imagination
  function imagineScene({ heading, fullText, speakerCount, conflictScore, lagScore, genreProfile, genresList, isNight, cat, index, totalScenes }) {
    const visualHits = countMatches(fullText, SENSORY_VISUAL_TERMS);
    const audioHits = countMatches(fullText, SENSORY_AUDIO_TERMS);
    const lightHits = countMatches(fullText, LIGHT_IRONY_TERMS);
    const darkHits = countMatches(fullText, DARK_TENSION_TERMS);
    const wc = Math.max(25, countWords(fullText));
    const sensoryDensity = (visualHits.count + audioHits.count * 1.25) / (wc / 100);
    const sensoryScore = Math.round(clamp(28 + sensoryDensity * 6.8, 22, 98));
    const hasIronicContrast = lightHits.count >= 1 && darkHits.count >= 1;
    const isNightScene = isNight || /\b(night|dark|midnight|shadow|evening|dusk)\b/i.test(heading + ' ' + fullText);
    const p = totalScenes <= 1 ? 0.5 : index / (totalScenes - 1);

    let mood = 'Balanced Natural Light';
    if (hasIronicContrast) mood = 'Bright Surface / Dark Undertone';
    else if (isNightScene && conflictScore >= 62) mood = 'High-Contrast Shadows & Tension';
    else if (isNightScene && conflictScore < 44) mood = 'Dim, Quiet & Reflective';
    else if (cat.id === 'adfilm') mood = conflictScore >= 58 ? 'Crisp, High-Energy Commercial' : 'Warm Lifestyle Frame';
    else if (cat.id === 'documentary') mood = conflictScore >= 58 ? 'Raw Handheld Urgency' : 'Calm Observational Tone';
    else if (conflictScore >= 72) mood = 'Electric & Urgent';
    else if (lightHits.count >= 2) mood = 'Warm & Expressive';
    else if (darkHits.count >= 2) mood = 'Moody & Unsettling';

    let staging = 'Medium storytelling frame';
    if (cat.id === 'adfilm') {
      staging = p < 0.25 ? 'Fast 1.5s scroll-stop close-up' : p > 0.72 ? 'Clean hero shot + endcard' : 'Snappy cuts: problem → relief';
    } else if (cat.id === 'documentary') {
      staging = speakerCount >= 2 ? 'Intercut interviews over real B-roll' : 'Voiceover paired with intimate B-roll';
    } else if (cat.id === 'pilot') {
      staging = index === 0 ? 'Bold cold-open establishing frame' : speakerCount >= 3 ? 'Ensemble framing showing cast dynamics' : 'Character-defining close-up';
    } else if (cat.id === 'featurefilm') {
      staging = speakerCount >= 3 ? 'Wide blocking shifting power in the room' : speakerCount === 2 ? 'Two-shot tightening into close-ups' : 'Intimate solo frame';
    } else {
      staging = speakerCount >= 3 ? 'Tight group reaction framing' : speakerCount === 2 ? 'Close two-person confrontation' : 'Minimalist close-up on emotion';
    }

    const genreTip = buildGenreTipForScene(genresList, genreProfile, { conflictScore, exchanges: speakerCount }, index, totalScenes);
    const cueSummary = visualHits.matched.concat(audioHits.matched).slice(0, 3).join(', ');
    let visualNote = '';
    if (hasIronicContrast) {
      visualNote = `Strong ironic contrast (${lightHits.matched[0]} vs. ${darkHits.matched[0]}). For ${genreProfile.label}: ${genreTip}`;
    } else if (sensoryScore >= 68 && cueSummary) {
      visualNote = `Easy to picture (${cueSummary}). As ${genreProfile.label}: ${genreTip}`;
    } else if (lagScore >= 58) {
      visualNote = `Feels visually calm in the frame. To sharpen ${genreProfile.label}: ${genreTip}`;
    } else {
      visualNote = `Plays as ${staging.toLowerCase()}. For ${genreProfile.label}: ${genreTip}`;
    }

    return {
      mood,
      staging,
      sensoryScore,
      hasIronicContrast,
      visualCues: visualHits.matched.slice(0, 4),
      audioCues: audioHits.matched.slice(0, 3),
      visualNote
    };
  }

  function analyzeScreenplay(script) {
    const scenes = (script && script.scenes && script.scenes.length) ? script.scenes : [];
    if (!scenes.length) return null;

    // TRUST the user's selected Category & Genres completely!
    const category = getCategory(script.category || 'shortfilm');
    const defaultGenres = category.id === 'adfilm' ? ['Commercial'] : category.id === 'documentary' ? ['Social'] : ['Drama'];
    const genresList = normalizeGenres(script.genres && script.genres.length ? script.genres : (script.genre || defaultGenres));
    const genreProfile = getBlendedGenreProfile(genresList);
    const genre = genreProfile.label;

    const totalScenes = scenes.length;
    const issues = [];
    let issueSeq = 1;
    const addIssue = (obj) => issues.push({ id: `iss_${issueSeq++}`, ...obj });

    const allText = scenes.map((sc) => sc.blocks.map((b) => b.text || '').join(' ')).join(' ');
    const totalWordsPre = countWords(allText);
    const dnaRanked = detectGenreSignals(allText, totalWordsPre);
    const selectedKeySet = new Set(genresList.map((g) => findProfileKey(g) || g));
    const selectedResults = genresList.map((g) => {
      const k = findProfileKey(g);
      const found = dnaRanked.find((d) => d.genre === k);
      return {
        selected: g,
        mappedKey: k,
        score: found ? found.score : 60,
        sigHits: found ? found.sigHits : 0,
        termHits: found ? found.termHits : 0,
        matchedTerms: found ? found.matchedTerms : []
      };
    });

    const charMap = new Map();
    let totalWords = 0;
    let totalDialogueWords = 0;
    let totalActionWords = 0;
    let totalStoryHits = 0;
    let totalActiveHits = 0;
    let totalPassiveHits = 0;
    let totalExpositionHits = 0;

    const formalHeadingCount = scenes.filter((sc, i) => /^(INT\.|EXT\.|INT\.\/EXT\.|I\/E)/i.test(getSceneHeading(sc, i))).length;
    const usesScreenplayFormat = formalHeadingCount >= Math.max(1, Math.floor(totalScenes * 0.4));

    const sceneMetrics = scenes.map((scene, idx) => {
      const blocks = scene.blocks || [];
      const heading = getSceneHeading(scene, idx);
      const p = totalScenes === 1 ? 0.5 : idx / (totalScenes - 1);
      const act = beatLabelForCategory(p, totalScenes, idx, category);
      const ideal = interpolateCurve(category.idealCurve, p);

      let sceneWords = 0;
      let dialogueWords = 0;
      let actionWords = 0;
      let dialogueBlocks = 0;
      let actionBlocks = 0;
      let questionCount = 0;
      let exclaimCount = 0;
      let dashBreakCount = 0;
      let quoteCount = 0;
      let shortPunchLines = 0;
      let speakersInScene = new Set();
      let lastSpeaker = '';
      let speakerSwitches = 0;
      const sceneIssues = [];
      let fullText = '';
      let dialogueText = '';
      let actionText = '';
      let activeSpeaker = null;

      blocks.forEach((bl) => {
        const text = (bl.text || '').trim();
        if (!text) return;
        const wc = countWords(text);
        if (bl.type === 'heading' || bl.type === 'transition') return;

        fullText += ' ' + text;
        sceneWords += wc;
        questionCount += (text.match(/\?/g) || []).length;
        exclaimCount += (text.match(/!/g) || []).length;
        dashBreakCount += (text.match(/—|--/g) || []).length;
        quoteCount += Math.floor((text.match(/"/g) || []).length / 2);

        if (bl.type === 'character') {
          const clean = cleanCharacterName(text);
          if (clean) {
            activeSpeaker = clean;
            speakersInScene.add(clean);
            if (lastSpeaker && lastSpeaker !== clean) speakerSwitches++;
            lastSpeaker = clean;
            if (!charMap.has(clean)) {
              charMap.set(clean, { name: clean, lines: 0, words: 0, scenes: new Set(), conflictHits: 0 });
            }
            charMap.get(clean).scenes.add(idx);
          }
          return;
        }

        if (bl.type === 'dialogue') {
          dialogueBlocks++;
          dialogueWords += wc;
          dialogueText += ' ' + text;
          if (wc <= 10) shortPunchLines++;
          if (activeSpeaker && charMap.has(activeSpeaker)) {
            const c = charMap.get(activeSpeaker);
            c.lines += 1;
            c.words += wc;
            c.conflictHits += countMatches(text, CORE_CONFLICT_TERMS).count + (text.match(/[?!]/g) || []).length;
          }

          if (category.id !== 'documentary') {
            const expHit = countMatches(text, EXPOSITION_MARKERS);
            if ((wc >= 42 && expHit.count >= 1) || expHit.count >= 2) {
              const iss = {
                dimension: 'flaw',
                category: 'Info-Dump Speech',
                severity: wc >= 58 || expHit.count >= 2 ? 'critical' : 'warning',
                sceneIndex: idx,
                sceneHeading: heading,
                title: `Heavy backstory in ${activeSpeaker || 'dialogue'}'s speech`,
                description: `${wc} words explain past events (${expHit.matched.slice(0, 3).join(', ')}). Break it into back-and-forth conflict for stronger ${genre} energy.`,
                excerpt: snippet(text),
                fix: `Reveal only 1 clue through tension — let the other character push back or react.`,
                scoreLift: wc >= 58 ? 5 : 3
              };
              sceneIssues.push(iss);
              addIssue(iss);
            } else if (wc >= 62 && category.id !== 'adfilm') {
              const iss = {
                dimension: 'lag',
                category: 'Long Speech',
                severity: 'warning',
                sceneIndex: idx,
                sceneHeading: heading,
                title: `Long unbroken speech (${wc} words)`,
                description: `Extended speeches can slow viewer rhythm in a ${category.name.toLowerCase()}.`,
                excerpt: snippet(text),
                fix: `Tighten under 35 words or split with a silence beat, action, or interruption.`,
                scoreLift: 3
              };
              sceneIssues.push(iss);
              addIssue(iss);
            }
          }
          return;
        }

        if (bl.type === 'action') {
          actionBlocks++;
          actionWords += wc;
          actionText += ' ' + text;
          if (usesScreenplayFormat && category.id !== 'documentary' && wc >= 72) {
            const iss = {
              dimension: 'flaw',
              category: 'Dense Action Block',
              severity: 'suggestion',
              sceneIndex: idx,
              sceneHeading: heading,
              title: `Dense paragraph (${wc} words)`,
              description: `Long prose blocks slow pacing on the page.`,
              excerpt: snippet(text),
              fix: `Break into 2–3 crisp visual shots so readers imagine it effortlessly.`,
              scoreLift: 1
            };
            sceneIssues.push(iss);
            addIssue(iss);
          }
        }
      });

      // UNIVERSAL dramatic mechanics (doesn't punish scripts for lacking cliché genre words!)
      const conflictHit = countMatches(fullText, CORE_CONFLICT_TERMS);
      const genreHit = countMatches(fullText, genreProfile.terms);
      const reversalHit = countMatches(fullText, REVERSAL_TERMS);
      const stakesHit = countMatches(fullText, STAKES_TERMS);
      const expoHit = countMatches(dialogueText || fullText, EXPOSITION_MARKERS);
      const passiveHit = countMatches(fullText, PASSIVE_TERMS);
      const smallTalkHit = countMatches(fullText, SMALL_TALK_TERMS);
      const activeHit = countMatches(fullText, ACTIVE_VERBS);
      const docHit = countMatches(fullText, DOC_THESIS_TERMS);
      const adHit = countMatches(fullText, AD_CTA_TERMS);
      const pilotHit = countMatches(fullText, PILOT_HOOK_TERMS);

      totalWords += sceneWords;
      totalDialogueWords += dialogueWords;
      totalActionWords += actionWords;
      totalStoryHits += conflictHit.count + genreHit.count;
      totalActiveHits += activeHit.count;
      totalPassiveHits += passiveHit.count;
      totalExpositionHits += expoHit.count;

      const norm = Math.max(40, sceneWords) / 100;
      const frictionSignals = (conflictHit.count * 1.15 + genreHit.count * 0.65 + questionCount * 0.9 + exclaimCount * 0.85 + dashBreakCount * 0.55) / norm;
      const stakesDensity = (stakesHit.count * 0.95) / norm;
      const reversalBoost = Math.min(16, reversalHit.count * 5.0);
      const effectiveExchanges = speakerSwitches + Math.min(5, quoteCount);
      const exchangeBoost = Math.min(16, effectiveExchanges * 3.4 + shortPunchLines * 1.2);

      let categoryBoost = 0;
      if (category.id === 'documentary') categoryBoost = Math.min(18, (docHit.count / norm) * 4.0);
      else if (category.id === 'adfilm') categoryBoost = Math.min(20, (adHit.count / norm) * 4.2);
      else if (category.id === 'pilot') categoryBoost = Math.min(12, (pilotHit.count / norm) * 2.8);

      const lightHit = countMatches(fullText, LIGHT_IRONY_TERMS);
      const darkHit = countMatches(fullText, DARK_TENSION_TERMS);
      const ironicBonus = (lightHit.count >= 1 && darkHit.count >= 1) ? (genreProfile.isContrastBlend ? 10 : 5) : 0;
      const passivePenalty = Math.min(16, (passiveHit.count / norm) * 2.4 + smallTalkHit.count * 4.0);

      const rawConflict =
        28 +
        Math.min(38, frictionSignals * 5.8) +
        Math.min(14, stakesDensity * 4.0) +
        reversalBoost +
        exchangeBoost +
        categoryBoost +
        ironicBonus +
        Math.min(9, activeHit.count * 1.4) -
        passivePenalty * 0.45;

      const conflictScore = Math.round(clamp(rawConflict, 20, 96));

      const tailText = blocks.slice(-3).map((b) => b.text || '').join(' ');
      const tailSignals =
        countMatches(tailText, CORE_CONFLICT_TERMS).count +
        countMatches(tailText, REVERSAL_TERMS).count +
        (category.id === 'adfilm' ? countMatches(tailText, AD_CTA_TERMS).count : 0);
      const hasStrongTurn = tailSignals >= 1 || /[!?—]/.test(tailText);

      const wordsPerMin = category.id === 'adfilm' ? 130 : 155;
      const estMinutes = Math.max(0.2, Number(((sceneWords + 10) / wordsPerMin).toFixed(1)));

      const avgBlockWords = (dialogueBlocks + actionBlocks) > 0 ? sceneWords / (dialogueBlocks + actionBlocks) : sceneWords;
      const rawLag =
        16 +
        (100 - conflictScore) * 0.40 +
        Math.min(12, (passiveHit.count / norm) * 2.0) +
        Math.min(16, smallTalkHit.count * 5.0) +
        (category.id !== 'documentary' ? Math.min(12, expoHit.count * 4.8) : 0) +
        (category.id === 'adfilm' && sceneWords > 95 ? 14 : 0) +
        (avgBlockWords > 46 && category.id !== 'documentary' ? Math.min(10, (avgBlockWords - 46) * 0.5) : 0) +
        (!hasStrongTurn ? 6 : 0) -
        Math.min(12, activeHit.count * 1.8);

      const lagScore = Math.round(clamp(rawLag, 10, 90));
      const momentumScore = Math.round(clamp(100 - lagScore + (hasStrongTurn ? 4 : -3), 14, 96));
      const tensionScore = Math.round(clamp(conflictScore * 0.76 + momentumScore * 0.24, 14, 98));

      const lowThresh = category.id === 'documentary' ? 36 : 42;
      if (conflictScore < lowThresh) {
        const iss = {
          dimension: 'conflict',
          category: `Light ${genre} Tension`,
          severity: conflictScore < 30 ? 'critical' : 'warning',
          sceneIndex: idx,
          sceneHeading: heading,
          title: `Scene ${idx + 1} feels calm for ${genre} (${conflictScore}/100)`,
          description: `For a ${genre.toLowerCase()} ${category.name.toLowerCase()}, raise friction around ${genreProfile.focus}.`,
          excerpt: snippet(blocks.find((b) => b.type === 'action' || b.type === 'dialogue')?.text || heading),
          fix: buildGenreTipForScene(genresList, genreProfile, { conflictScore, exchanges: effectiveExchanges }, idx, totalScenes),
          scoreLift: conflictScore < 30 ? 5 : 3
        };
        sceneIssues.push(iss);
        addIssue(iss);
      }

      if (smallTalkHit.count >= 2 && category.id !== 'documentary') {
        const iss = {
          dimension: 'lag',
          category: 'Filler / Small Talk',
          severity: 'warning',
          sceneIndex: idx,
          sceneHeading: heading,
          title: `Filler conversation slows Scene ${idx + 1}`,
          description: `Routine lines (${smallTalkHit.matched.slice(0, 3).join(', ')}) add drag without raising tension.`,
          excerpt: snippet(dialogueText || actionText),
          fix: `Enter later in the moment and cut polite lines unless they hide tension or comedy.`,
          scoreLift: 4
        };
        sceneIssues.push(iss);
        addIssue(iss);
      }

      if (!hasStrongTurn && idx < totalScenes - 1 && conflictScore < 58) {
        const iss = {
          dimension: 'flaw',
          category: 'Flat Scene Ending',
          severity: 'suggestion',
          sceneIndex: idx,
          sceneHeading: heading,
          title: `Scene ${idx + 1} ends without a pull forward`,
          description: `A calm exit softens momentum into Scene ${idx + 2}.`,
          excerpt: snippet(tailText),
          fix: `End on a question, reversal, emotional sting, or decision.`,
          scoreLift: 2
        };
        sceneIssues.push(iss);
        addIssue(iss);
      }

      const isNight = /\bNIGHT|EVENING|DUSK|MIDNIGHT\b/i.test(heading);
      const imagination = imagineScene({
        heading, fullText, speakerCount: speakersInScene.size,
        conflictScore, lagScore, genreProfile, genresList,
        isNight, cat: category, index: idx, totalScenes
      });

      return {
        index: idx, id: scene.id, heading, act, position: p, idealTension: ideal,
        words: sceneWords, dialogueWords, actionWords, estMinutes,
        speakerCount: speakersInScene.size, exchanges: effectiveExchanges,
        conflictScore, lagScore, momentumScore, tensionScore, hasStrongTurn,
        imagination,
        flawCount: sceneIssues.filter((i) => i.dimension === 'flaw').length,
        issueCount: sceneIssues.length, issues: sceneIssues,
        isDeadZone: false, isPeak: false, status: 'strong'
      };
    });

    // Category-specific constructive tips (gentle & helpful, NOT harsh overrides!)
    const endingText = scenes.slice(-Math.max(1, Math.ceil(totalScenes * 0.25))).map((sc) => sc.blocks.map((b) => b.text || '').join(' ')).join(' ');
    if (category.id === 'adfilm' && countMatches(endingText, AD_CTA_TERMS).count === 0) {
      addIssue({
        dimension: 'flaw',
        category: 'Ad Ending / CTA',
        severity: 'warning',
        sceneIndex: totalScenes - 1,
        sceneHeading: sceneMetrics[totalScenes - 1].heading,
        title: `Consider adding a clearer payoff or CTA`,
        description: `For an Ad Film, the closing seconds work best with a memorable tagline, brand reveal, or action step.`,
        excerpt: snippet(endingText),
        fix: `End with one crisp message the viewer remembers immediately.`,
        scoreLift: 4
      });
    }
    if (category.id === 'pilot' && countMatches(endingText, PILOT_HOOK_TERMS).count === 0 && !/\?/.test(endingText)) {
      addIssue({
        dimension: 'conflict',
        category: 'Series Hook',
        severity: 'warning',
        sceneIndex: totalScenes - 1,
        sceneHeading: sceneMetrics[totalScenes - 1].heading,
        title: `Strengthen the "next episode" hook at the end`,
        description: `TV pilots build momentum when the final moment plants a bigger mystery or threat.`,
        excerpt: snippet(endingText),
        fix: `Close on an unanswered question, new arrival, or twist that pulls viewers into Episode 2.`,
        scoreLift: 4
      });
    }

    // Slow Zone detection
    let deadZoneRuns = [];
    let runStart = -1;
    sceneMetrics.forEach((m, i) => {
      const sluggish = m.conflictScore < 44 || m.lagScore >= category.maxGoodLag;
      if (sluggish) { if (runStart === -1) runStart = i; }
      else { if (runStart !== -1 && i - runStart >= 2) deadZoneRuns.push([runStart, i - 1]); runStart = -1; }
    });
    if (runStart !== -1 && totalScenes - runStart >= 2) deadZoneRuns.push([runStart, totalScenes - 1]);
    deadZoneRuns.forEach(([a, b]) => {
      for (let i = a; i <= b; i++) sceneMetrics[i].isDeadZone = true;
      addIssue({
        dimension: 'lag',
        category: 'Slow Section',
        severity: 'critical',
        sceneIndex: a,
        sceneHeading: `Scenes ${a + 1}–${b + 1}`,
        title: `${category.zoneLabel}: Scenes ${a + 1}–${b + 1}`,
        description: `${b - a + 1} consecutive scenes lose tension or drag for a ${category.name.toLowerCase()}.`,
        excerpt: sceneMetrics.slice(a, b + 1).map((m) => `S${m.index + 1}: C${m.conflictScore}, Lag ${m.lagScore}%`).join(' • '),
        fix: `Trim extra beats, combine two scenes, or insert a surprise turn in Scene ${a + 1}.`,
        scoreLift: Math.min(8, (b - a + 1) * 2)
      });
    });

    // Peak markers & statuses
    const sortedByTension = [...sceneMetrics].sort((a, b) => b.tensionScore - a.tensionScore);
    sortedByTension.slice(0, totalScenes >= 5 ? 2 : 1).forEach((s) => {
      if (s.tensionScore >= 56) sceneMetrics[s.index].isPeak = true;
    });
    sceneMetrics.forEach((m) => {
      const hasCrit = m.issues.some((i) => i.severity === 'critical');
      if (m.isDeadZone || m.lagScore >= category.maxGoodLag + 6) m.status = 'lag';
      else if (hasCrit || m.conflictScore < 38) m.status = 'flaw';
      else if (m.conflictScore < 58 || m.flawCount >= 1) m.status = 'warn';
      else m.status = 'strong';
    });

    // 6-Axis Dimension Scores
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const avgConflict = avg(sceneMetrics.map((m) => m.conflictScore));
    const peakConflict = Math.max(...sceneMetrics.map((m) => m.conflictScore));
    const conflictDim = Math.round(clamp(avgConflict * 0.72 + peakConflict * 0.28, 18, 98));

    const avgLag = Math.round(clamp(avg(sceneMetrics.map((m) => m.lagScore)) + deadZoneRuns.length * 4.5, 8, 92));
    const pacingDim = Math.round(clamp(100 - avgLag, 14, 98));

    const mae = avg(sceneMetrics.map((m) => Math.abs(m.tensionScore - m.idealTension)));
    const turnRatio = sceneMetrics.filter((m) => m.hasStrongTurn).length / totalScenes;
    const structureDim = Math.round(clamp(100 - mae * 0.85 + turnRatio * 14, 24, 98));

    const dialogueRatioGlobal = totalWords > 0 ? totalDialogueWords / totalWords : 0;
    const [dMin, dMax] = category.idealDialogueRange;
    const ratioPenalty = dialogueRatioGlobal > dMax ? (dialogueRatioGlobal - dMax) * 32 : dialogueRatioGlobal < dMin && usesScreenplayFormat ? (dMin - dialogueRatioGlobal) * 16 : 0;
    const dialogueDim = Math.round(clamp(68 + Math.min(18, avg(sceneMetrics.map((m) => m.exchanges)) * 4) - totalExpositionHits * 4.2 - ratioPenalty, 24, 97));

    const agencyRatio = totalActiveHits / Math.max(1, totalActiveHits + totalPassiveHits);
    const stakesDim = Math.round(clamp(34 + agencyRatio * 38 + Math.min(24, totalStoryHits * 0.6), 24, 98));

    const hookBase = sceneMetrics[0].tensionScore;
    const endPeak = Math.max(...sceneMetrics.slice(Math.floor(totalScenes * 0.65)).map((m) => m.tensionScore));
    const hookDim = Math.round(clamp(hookBase * 0.5 + endPeak * 0.44 + (totalScenes >= 3 ? 6 : 0), 22, 98));

    // Final Weighted Score (strictly by user's Category & Genre — NO unfair mismatch override!)
    const w = category.weights;
    const criticalCount = issues.filter((i) => i.severity === 'critical').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;
    const flawsOnlyCount = issues.filter((i) => i.dimension === 'flaw').length;
    const conflictIssuesCount = issues.filter((i) => i.dimension === 'conflict').length;
    const lagIssuesCount = issues.filter((i) => i.dimension === 'lag').length;

    const baseOverall =
      conflictDim * w.conflict +
      pacingDim * w.pacing +
      structureDim * w.structure +
      dialogueDim * w.dialogue +
      stakesDim * w.stakes +
      hookDim * w.hook;

    const overallScore = Math.round(clamp(baseOverall - Math.min(5, criticalCount * 0.8), 22, 98));
    const grade = scoreToGrade(overallScore);
    const verdict = scoreToVerdict(overallScore, category.name);

    const sevOrder = { critical: 0, warning: 1, suggestion: 2 };
    issues.sort((a, b) => (sevOrder[a.severity] - sevOrder[b.severity]) || (b.scoreLift - a.scoreLift));

    const catCount = new Map();
    issues.forEach((iss) => catCount.set(iss.category, (catCount.get(iss.category) || 0) + 1));
    const flawBreakdown = Array.from(catCount.entries())
      .map(([catName, count]) => ({
        category: catName,
        count,
        dimension: issues.find((i) => i.category === catName)?.dimension || 'flaw'
      }))
      .sort((a, b) => b.count - a.count);

    const characters = Array.from(charMap.values())
      .map((c) => ({
        name: c.name, lines: c.lines, words: c.words, scenes: c.scenes.size, conflictHits: c.conflictHits,
        avgLineLen: c.lines ? Math.round(c.words / c.lines) : 0,
        sharePct: totalDialogueWords > 0 ? Math.round((c.words / totalDialogueWords) * 100) : 0
      }))
      .sort((a, b) => b.words - a.words)
      .slice(0, 7);

    const totalMinutes = Number(sceneMetrics.reduce((sum, m) => sum + m.estMinutes, 0).toFixed(1));
    const weakestScene = sceneMetrics.reduce((a, b) => (a.tensionScore < b.tensionScore ? a : b), sceneMetrics[0]);
    const strongestScene = sceneMetrics.reduce((a, b) => (a.tensionScore > b.tensionScore ? a : b), sceneMetrics[0]);
    const avgImagination = Math.round(avg(sceneMetrics.map((m) => m.imagination?.sensoryScore || 50)));
    const ironicScenes = sceneMetrics.filter((m) => m.imagination?.hasIronicContrast).length;

    const avgSelectedSignal = Math.round(avg(selectedResults.map((r) => r.score)));
    const summary = [
      `Evaluated as your chosen ${genre} ${category.name}: "${script.title || 'Untitled'}" scores ${overallScore}/100 (${grade}) — ${verdict.label}.`,
      `Conflict scores ${conflictDim}/100 (strongest in Scene ${strongestScene.index + 1}, lightest in Scene ${weakestScene.index + 1}) with ${avgImagination}/100 visual feel${ironicScenes ? ` and ${ironicScenes} scene(s) with ironic contrast` : ''}.`,
      deadZoneRuns.length > 0
        ? `Found ${deadZoneRuns.length} slow section${deadZoneRuns.length > 1 ? 's' : ''} (average lag: ${avgLag}%) and ${flawsOnlyCount} flaw${flawsOnlyCount === 1 ? '' : 's'} to tighten for stronger ${genre} impact.`
        : `Pacing moves with ${avgLag}% lag and ${flawsOnlyCount} flaw${flawsOnlyCount === 1 ? '' : 's'} to polish.`
    ].join(' ');

    const rLabels = category.radarLabels || ['Conflict', 'Pacing', 'Structure', 'Dialogue', 'Stakes', 'Hook'];

    return {
      analyzedAt: new Date().toISOString(),
      categoryId: category.id,
      categoryName: category.name,
      categoryIcon: category.icon,
      chartConfig: {
        title: category.chartTitle,
        sub: category.chartSub,
        curveLabel: category.curveLabel,
        idealCurveLabel: category.idealCurveLabel,
        zoneLabel: category.zoneLabel,
        color: category.color
      },
      genre,
      genres: genresList,
      genreFitScore: avgSelectedSignal,
      genreMatchStatus: 'selected',
      genrePenalty: 0,
      genreDNA: dnaRanked.slice(0, 6),
      selectedGenreScores: selectedResults,
      detectedTopGenres: dnaRanked.slice(0, 3),
      visualScore: avgImagination,
      ironicSceneCount: ironicScenes,
      usesScreenplayFormat,
      scriptTitle: script.title || 'Untitled Script',
      overallScore,
      grade,
      verdict,
      summary,
      totals: {
        scenes: totalScenes,
        words: totalWords,
        dialogueWords: totalDialogueWords,
        actionWords: totalActionWords,
        dialoguePct: totalWords ? Math.round((totalDialogueWords / totalWords) * 100) : 0,
        estMinutes: totalMinutes,
        conflictScore: conflictDim,
        genreFitScore: avgSelectedSignal,
        lagScore: avgLag,
        pacingScore: pacingDim,
        flawCount: flawsOnlyCount,
        conflictIssueCount: conflictIssuesCount,
        lagIssueCount: lagIssuesCount,
        issueCount: issues.length,
        criticalCount,
        warningCount,
        deadZoneCount: deadZoneRuns.length
      },
      dimensions: [
        { key: 'conflict', label: rLabels[0], value: conflictDim, target: 80 },
        { key: 'pacing', label: rLabels[1], value: pacingDim, target: 78 },
        { key: 'structure', label: rLabels[2], value: structureDim, target: 78 },
        { key: 'dialogue', label: rLabels[3], value: dialogueDim, target: 76 },
        { key: 'stakes', label: rLabels[4], value: stakesDim, target: 78 },
        { key: 'hook', label: rLabels[5], value: hookDim, target: 80 }
      ],
      sceneMetrics,
      deadZoneRuns,
      weakestScene,
      strongestScene,
      issues,
      flawBreakdown,
      characters
    };
  }

  function detectFromRawText(rawText, scenesCount = null) {
    const text = (rawText || '').trim();
    const totalWords = countWords(text);
    const dnaRanked = detectGenreSignals(text, totalWords);
    const suggestedGenres = dnaRanked.slice(0, 2).map((d) => d.genre);
    const estScenes = scenesCount || Math.max(1, text.split(/\n{2,}/).filter((p) => p.trim()).length);
    let catId = 'shortfilm';
    if (totalWords <= 280 && countMatches(text, AD_CTA_TERMS).count >= 3) catId = 'adfilm';
    else if (totalWords >= 3200 || estScenes >= 18) catId = 'featurefilm';
    else if (countMatches(text, DOC_THESIS_TERMS).count >= 8) catId = 'documentary';
    return {
      totalWords,
      estScenes,
      dnaTop: dnaRanked.slice(0, 6),
      suggestedGenres,
      suggestedCategory: getCategory(catId)
    };
  }

  global.WriterAI = global.WriterAI || {};
  global.WriterAI.Analyzer = { analyzeScreenplay, detectFromRawText, scoreToGrade, scoreToVerdict };
})(window);
