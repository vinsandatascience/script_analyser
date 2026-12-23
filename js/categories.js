(function (global) {
  'use strict';

  const CATEGORIES = [
    {
      id: 'shortfilm',
      name: 'Short Film',
      shortName: 'Short Film',
      icon: 'catShort',
      color: '#f59e0b',
      softBg: 'rgba(245, 158, 11, 0.14)',
      borderColor: 'rgba(245, 158, 11, 0.4)',
      targetTime: '1–30 min',
      wordRange: [120, 4800],
      sceneRange: [1, 28],
      description: 'Tight arc, sharp conflict & punchy ending.',
      chartTitle: 'Short Film Arc & Ending Punch',
      chartSub: 'Measures quick hook, focused escalation, and final-scene punch',
      curveLabel: 'Story Intensity',
      idealCurveLabel: 'Ideal Short Film Curve',
      zoneLabel: 'SLOW BEAT',
      weights: { conflict: 0.28, pacing: 0.24, structure: 0.15, dialogue: 0.12, stakes: 0.10, hook: 0.11 },
      idealCurve: [[0.0, 58], [0.20, 70], [0.46, 76], [0.72, 88], [0.90, 96], [1.0, 72]],
      beatLabels: ['Hook', 'Setup', 'Conflict', 'Turn', 'Peak', 'Punch'],
      idealDialogueRange: [0.18, 0.74],
      maxGoodLag: 54,
      radarLabels: ['Conflict', 'Pacing', 'Focus', 'Dialogue', 'Stakes', 'Ending Punch']
    },
    {
      id: 'featurefilm',
      name: 'Feature Film',
      shortName: 'Feature',
      icon: 'catFeature',
      color: '#f43f5e',
      softBg: 'rgba(244, 63, 94, 0.14)',
      borderColor: 'rgba(244, 63, 94, 0.4)',
      targetTime: '75–150 min',
      wordRange: [3000, 26000],
      sceneRange: [12, 160],
      description: 'Full 3-act story, stakes & climax.',
      chartTitle: 'Feature 3-Act Tension & Stakes Arc',
      chartSub: 'Tracks Act 1 setup, Midpoint shift, All Is Lost, and Climax payoff',
      curveLabel: 'Dramatic Tension',
      idealCurveLabel: 'Classic 3-Act Curve',
      zoneLabel: 'ACT 2 SAG',
      weights: { conflict: 0.27, pacing: 0.19, structure: 0.22, dialogue: 0.13, stakes: 0.11, hook: 0.08 },
      idealCurve: [[0.0, 50], [0.14, 62], [0.27, 72], [0.39, 64], [0.52, 84], [0.67, 78], [0.79, 88], [0.90, 96], [1.0, 58]],
      beatLabels: ['Act 1', 'Break 2', 'Midpoint', 'Act 2', 'Crisis', 'Climax', 'End'],
      idealDialogueRange: [0.30, 0.72],
      maxGoodLag: 58,
      radarLabels: ['Conflict', 'Pacing', '3-Act Arc', 'Dialogue', 'Stakes', 'Climax']
    },
    {
      id: 'adfilm',
      name: 'Ad Film',
      shortName: 'Ad Film',
      icon: 'catAd',
      color: '#38bdf8',
      softBg: 'rgba(56, 189, 248, 0.14)',
      borderColor: 'rgba(56, 189, 248, 0.4)',
      targetTime: '15–90 sec',
      wordRange: [25, 360],
      sceneRange: [1, 8],
      description: 'Fast hook, tension, solution & CTA.',
      chartTitle: 'Ad Film Attention & Recall Curve',
      chartSub: 'Tracks 0–3s scroll-stop hook, problem turn, brand reveal & CTA recall',
      curveLabel: 'Viewer Attention',
      idealCurveLabel: 'High-Recall Ad Curve',
      zoneLabel: 'DROP-OFF',
      weights: { conflict: 0.18, pacing: 0.26, structure: 0.14, dialogue: 0.10, stakes: 0.12, hook: 0.20 },
      idealCurve: [[0.0, 82], [0.22, 86], [0.48, 90], [0.72, 95], [0.88, 92], [1.0, 88]],
      beatLabels: ['0–3s Hook', 'Problem', 'Brand Turn', 'Payoff', 'CTA'],
      idealDialogueRange: [0.0, 0.85],
      maxGoodLag: 46,
      radarLabels: ['Brand Tension', 'Brevity', 'Ad Flow', 'Clarity', 'Emotion', 'Hook & CTA']
    },
    {
      id: 'pilot',
      name: 'Pilot Film',
      shortName: 'Pilot / Series',
      icon: 'catPilot',
      color: '#a855f7',
      softBg: 'rgba(168, 85, 247, 0.14)',
      borderColor: 'rgba(168, 85, 247, 0.4)',
      targetTime: '22–65 min',
      description: 'World hook, payoff & series cliffhanger.',
      chartTitle: 'Series Pilot Hook & Cliffhanger Arc',
      chartSub: 'Tracks Cold Open hook, world-building engine, episode payoff & cliffhanger',
      curveLabel: 'Binge Pull',
      idealCurveLabel: 'Ideal TV Pilot Curve',
      zoneLabel: 'LOW PULL',
      weights: { conflict: 0.25, pacing: 0.18, structure: 0.20, dialogue: 0.14, stakes: 0.10, hook: 0.13 },
      idealCurve: [[0.0, 72], [0.16, 62], [0.38, 74], [0.54, 82], [0.76, 86], [0.92, 94], [1.0, 86]],
      beatLabels: ['Cold Open', 'World', 'A-Plot', 'Twist', 'Payoff', 'Cliffhanger'],
      idealDialogueRange: [0.34, 0.78],
      maxGoodLag: 56,
      radarLabels: ['Series Engine', 'Pacing', 'Episode Arc', 'Cast Voice', 'Stakes', 'Cliffhanger']
    },
    {
      id: 'documentary',
      name: 'Documentary',
      shortName: 'Documentary',
      icon: 'catDoc',
      color: '#10b981',
      softBg: 'rgba(16, 185, 129, 0.14)',
      borderColor: 'rgba(16, 185, 129, 0.4)',
      targetTime: '15–110 min',
      description: 'Real question, human stakes & impact.',
      chartTitle: 'Documentary Curiosity & Impact Arc',
      chartSub: 'Tracks central question, real-world evidence, contrasting voices & takeaway',
      curveLabel: 'Engagement',
      idealCurveLabel: 'Ideal Doc Arc',
      zoneLabel: 'FLAT INFO',
      weights: { conflict: 0.20, pacing: 0.20, structure: 0.22, dialogue: 0.12, stakes: 0.15, hook: 0.11 },
      idealCurve: [[0.0, 62], [0.22, 68], [0.46, 78], [0.70, 84], [0.88, 90], [1.0, 74]],
      beatLabels: ['Question', 'Setup', 'Evidence', 'Contrast', 'Shift', 'Impact'],
      idealDialogueRange: [0.0, 0.95],
      maxGoodLag: 62,
      radarLabels: ['Voice Clash', 'Pacing', 'Thesis Flow', 'Narration', 'Human Stakes', 'Impact']
    }
  ];

  const GENRES = [
    'Drama',
    'Dark Comedy',
    'Comedy',
    'Thriller',
    'Horror',
    'Sci-Fi',
    'Romance',
    'Mystery',
    'Crime',
    'Action',
    'Psychological',
    'Fantasy',
    'Family',
    'Social',
    'Commercial'
  ];

  // Two-tier lexicons: signature (3x unmistakable DNA signals) + terms (1x supporting cues)
  const GENRE_PROFILES = {
    Drama: {
      focus: 'emotional dilemma, sacrifice, relationships, and truth',
      missingAdvice: 'Deepen personal stakes, emotional vulnerability, or a hard moral choice.',
      signature: ['forgive', 'forgiveness', 'regret', 'grief', 'guilt', 'sacrifice', 'tears', 'sob', 'broken', 'betray', 'confess', 'sorry', 'disappoint', 'heartbreak', 'alone', 'lonely', 'dilemma', 'estranged'],
      terms: ['love', 'family', 'father', 'mother', 'brother', 'sister', 'daughter', 'son', 'promise', 'miss', 'shame', 'pride', 'dream', 'change', 'leave', 'stay', 'home', 'heart', 'cry', 'hurt', 'pain', 'loss', 'truth', 'lie', 'secret', 'choice', 'remember', 'memory', 'hope', 'wish', 'trust', 'money', 'job', 'future', 'fear', 'silence', 'argument', 'fight', 'hug', 'goodbye', 'late', 'never', 'always', 'birthday', 'dinner']
    },
    'Dark Comedy': {
      focus: 'ironic contrast, absurd tragedy, polite cruelty, deadpan humor, and bleak reversals',
      missingAdvice: 'Add ironic juxtaposition — polite smiles or absurd everyday problems colliding with grim stakes.',
      signature: ['funeral', 'inheritance', 'will', 'deadpan', 'absurd', 'irony', 'ironic', 'poison', 'corpse', 'insurance', 'suicide', 'coffin', 'blackmail', 'crematorium', 'casket', 'morgue', 'awkward', 'oops', 'smirk', 'chuckle'],
      terms: ['birthday', 'cake', 'party', 'grave', 'dead', 'body', 'kill', 'blood', 'knife', 'smile', 'smiling', 'polite', 'sorry', 'fine', 'laugh', 'laughs', 'busted', 'caught', 'accident', 'mistake', 'ruined', 'mess', 'disaster', 'lie', 'pretend', 'secret', 'alibi', 'money', 'debt', 'boss', 'family', 'dinner', 'toast', 'cheers', 'gift', 'surprise', 'weird', 'uncomfortable', 'stare', 'freeze', 'blink', 'nervous', 'panic', 'crazy', 'dark', 'joke', 'ridiculous', 'normal', 'quiet']
    },
    Comedy: {
      focus: 'irony, awkward clashes, misunderstandings, escalation, and comedic timing',
      missingAdvice: 'Add comedic misunderstandings, witty reversals, physical mishaps, or escalating absurdity.',
      signature: ['joke', 'jokes', 'hilarious', 'giggle', 'chuckle', 'prank', 'punchline', 'awkward', 'ridiculous', 'embarrassed', 'oops', 'busted', 'goofy', 'silly', 'clumsy', 'sarcastically', 'snicker'],
      terms: ['laugh', 'laughs', 'funny', 'disaster', 'chaos', 'panic', 'pretend', 'accident', 'mistake', 'wrong', 'weird', 'crazy', 'trip', 'spill', 'crash', 'caught', 'lie', 'excuse', 'secret', 'surprise', 'party', 'cake', 'boss', 'mom', 'dad', 'wedding', 'date', 'rival', 'plan', 'ruined', 'bet', 'dare', 'mess', 'seriously', 'wink', 'smirk', 'cheers', 'smile', 'grin', 'dumb', 'idiots']
    },
    Thriller: {
      focus: 'suspense, danger, ticking clocks, secrets, reversals, and survival stakes',
      missingAdvice: 'Inject real danger, suspense, hidden motives, or a ticking deadline.',
      signature: ['hostage', 'blackmail', 'countdown', 'suspense', 'spy', 'assassin', 'stalk', 'stalker', 'wiretap', 'surveillance', 'ambush', 'sniper', 'detonate', 'bomb', 'kidnap', 'ransom', 'breach', 'interrogate', 'cover-up', 'extort'],
      terms: ['danger', 'threat', 'deadline', 'minutes', 'seconds', 'trap', 'trapped', 'escape', 'hide', 'hidden', 'secret', 'lie', 'betray', 'follow', 'chase', 'hunt', 'run', 'gun', 'knife', 'blood', 'dead', 'kill', 'poison', 'alarm', 'warning', 'locked', 'evidence', 'proof', 'wire', 'camera', 'crash', 'panic', 'whisper', 'shadow', 'suspect', 'too late', 'weapon', 'urgent']
    },
    Horror: {
      focus: 'dread, isolation, uncanny threat, escalating terror, and survival cost',
      missingAdvice: 'Add genuine dread, unsettling imagery, isolation, or an uncanny threat.',
      signature: ['ghost', 'demon', 'monster', 'haunted', 'curse', 'cursed', 'ritual', 'possessed', 'exorcism', 'corpse', 'zombie', 'vampire', 'slasher', 'nightmare', 'creepy', 'terror', 'macabre', 'bloody', 'grave', 'tomb', 'basement', 'attic', 'crawl', 'eerie'],
      terms: ['dark', 'darkness', 'shadow', 'shadows', 'scream', 'screams', 'blood', 'whisper', 'whispers', 'scratch', 'creak', 'footsteps', 'cold', 'freeze', 'trap', 'locked', 'alone', 'night', 'mirror', 'eyes', 'dead', 'body', 'run', 'hide', 'panic', 'breath', 'silent', 'slam', 'shatter', 'drag', 'vanish', 'disappear', 'fear', 'pale', 'flicker', 'flickers', 'bleed']
    },
    'Sci-Fi': {
      focus: 'world rules, futuristic tech, discovery, ethical stakes, and human consequence',
      missingAdvice: 'Anchor the story in speculative technology, science rules, future worlds, or AI/space conflict.',
      signature: ['spaceship', 'spacecraft', 'orbit', 'orbital', 'planet', 'galaxy', 'alien', 'aliens', 'android', 'cyborg', 'robot', 'robots', 'quantum', 'portal', 'wormhole', 'simulation', 'teleport', 'hologram', 'laser', 'starship', 'oxygen', 'airlock', 'thruster', 'titan', 'mars', 'colony', 'nanobot', 'clone', 'ai', 'cyber'],
      terms: ['space', 'signal', 'uplink', 'satellite', 'relay', 'machine', 'system', 'code', 'data', 'future', 'time', 'power', 'station', 'ship', 'virus', 'memory', 'reality', 'experiment', 'lab', 'protocol', 'override', 'core', 'extinction', 'control', 'warning', 'countdown', 'malfunction', 'breach', 'reactor', 'radiation', 'helmet', 'visor', 'deck', 'console']
    },
    Romance: {
      focus: 'desire, emotional vulnerability, chemistry, obstacles apart, and commitment',
      missingAdvice: 'Add romantic tension, longing, intimacy, or an obstacle keeping two leads apart.',
      signature: ['kiss', 'kisses', 'kissed', 'romance', 'romantic', 'soulmate', 'valentine', 'proposal', 'propose', 'fiance', 'bride', 'groom', 'jealous', 'jealousy', 'blush', 'blushes', 'heartbeat', 'yearning', 'passion', 'crush', 'lover', 'beloved', 'wedding'],
      terms: ['love', 'heart', 'miss', 'missed', 'feel', 'feelings', 'touch', 'hand', 'eyes', 'smile', 'date', 'marry', 'ring', 'promise', 'together', 'apart', 'leave', 'stay', 'rival', 'secret', 'confess', 'honest', 'afraid', 'hurt', 'trust', 'goodbye', 'rain', 'dance', 'letter', 'whisper', 'forever', 'choose', 'chance', 'sorry', 'dream', 'warm', 'embrace', 'hold']
    },
    Mystery: {
      focus: 'central question, clues, red herrings, suspicion, and final reveal',
      missingAdvice: 'Plant a clear unsolved puzzle, clues, suspicious alibis, and a satisfying reveal.',
      signature: ['detective', 'clue', 'clues', 'alibi', 'suspect', 'suspects', 'witness', 'investigate', 'investigation', 'forensic', 'microfiche', 'red herring', 'whodunit', 'interrogation', 'manifest', 'missing person', 'murder', 'homicide', 'casefile', 'solve'],
      terms: ['evidence', 'missing', 'disappear', 'disappeared', 'secret', 'hidden', 'lie', 'truth', 'note', 'letter', 'photo', 'key', 'lock', 'record', 'question', 'answer', 'reveal', 'twist', 'frame', 'guilty', 'innocent', 'proof', 'trace', 'follow', 'discover', 'mystery', 'why', 'who', 'harbor', 'folder', 'archive', 'report', 'dead', 'body']
    },
    Crime: {
      focus: 'moral compromise, heist/investigation tension, betrayal, and consequences',
      missingAdvice: 'Include criminal stakes, underworld rules, betrayal, or law-enforcement pressure.',
      signature: ['heist', 'vault', 'robbery', 'cartel', 'mafia', 'gangster', 'smuggle', 'ransom', 'snitch', 'double-cross', 'extort', 'launder', 'handcuffs', 'warrant', 'felony', 'homicide', 'alibi', 'blackmail', 'bribe', 'syndicate'],
      terms: ['steal', 'cash', 'money', 'deal', 'boss', 'gang', 'police', 'cop', 'detective', 'gun', 'evidence', 'witness', 'betray', 'arrest', 'prison', 'jail', 'court', 'crime', 'kill', 'debt', 'trap', 'escape', 'chase', 'hide', 'blood', 'trust', 'lie', 'power', 'empire', 'dirty', 'clean', 'pay', 'sidearm', 'sirens']
    },
    Action: {
      focus: 'kinetic obstacles, physical stakes, chases, combat, and urgent momentum',
      missingAdvice: 'Raise physical momentum with chases, combat, explosive obstacles, or daring rescues.',
      signature: ['explosion', 'explodes', 'grenade', 'rifle', 'sniper', 'helicopter', 'motorcycle', 'bullet', 'bullets', 'gunfight', 'shootout', 'martial', 'ambush', 'commando', 'detonate', 'parachute', 'stunt', 'combat', 'tank', 'missile', 'combat'],
      terms: ['fight', 'punch', 'kick', 'shoot', 'fire', 'explode', 'crash', 'chase', 'speed', 'jump', 'run', 'dive', 'slam', 'smash', 'grab', 'weapon', 'gun', 'blade', 'bomb', 'timer', 'rescue', 'escape', 'trap', 'strike', 'block', 'attack', 'destroy', 'enemy', 'mission', 'target', 'save', 'protect', 'battle', 'charge', 'race', 'blast']
    },
    Psychological: {
      focus: 'inner fracture, paranoia, unspoken pressure, control, and mind games',
      missingAdvice: 'Sharpen internal obsession, unreliable perception, quiet manipulation, or paranoia.',
      signature: ['paranoia', 'paranoid', 'hallucination', 'delusion', 'gaslight', 'schizo', 'obsession', 'obsessed', 'therapist', 'psychiatrist', 'asylum', 'trauma', 'dissociate', 'insomnia', 'manic', 'psychopath', 'unreliable', 'subconscious', 'split personality'],
      terms: ['mind', 'memory', 'forget', 'forgot', 'mirror', 'voice', 'voices', 'imagine', 'dream', 'nightmare', 'alone', 'silence', 'silent', 'watch', 'watching', 'stare', 'control', 'guilt', 'shame', 'crazy', 'mad', 'truth', 'lie', 'real', 'unreal', 'shadow', 'breath', 'heartbeat', 'sweat', 'tremble', 'freeze', 'trap', 'mask', 'pretend', 'smile', 'stares']
    },
    Fantasy: {
      focus: 'wonder, mythic stakes, quest obstacles, magic cost, and transformation',
      missingAdvice: 'Build imaginative world rules, mythic stakes, magical costs, or quest obstacles.',
      signature: ['dragon', 'dragons', 'wizard', 'witch', 'sorcerer', 'spell', 'spells', 'wand', 'kingdom', 'throne', 'prophecy', 'enchanted', 'elven', 'goblin', 'sword', 'mythic', 'rune', 'relic', 'phoenix', 'necromancer', 'demon'],
      terms: ['magic', 'crown', 'queen', 'king', 'curse', 'quest', 'beast', 'shadow', 'light', 'dark', 'portal', 'realm', 'ancient', 'secret', 'blood', 'oath', 'power', 'sacrifice', 'destiny', 'chosen', 'betray', 'survive', 'battle', 'ring', 'stone', 'storm', 'spirit', 'wish', 'forest', 'castle']
    },
    Family: {
      focus: 'generational clash, loyalty, shared history, warmth, and forgiveness',
      missingAdvice: 'Center the story around home bonds, parent-child friction, or shared family history.',
      signature: ['grandma', 'grandpa', 'grandmother', 'grandfather', 'parents', 'parenting', 'sibling', 'siblings', 'childhood', 'household', 'reunion', 'heirloom', 'inheritance', 'birthday', 'anniversary', 'christmas', 'diwali', 'thanksgiving'],
      terms: ['family', 'home', 'mother', 'mom', 'father', 'dad', 'sister', 'brother', 'son', 'daughter', 'child', 'kid', 'dinner', 'holiday', 'wedding', 'gift', 'cake', 'house', 'memory', 'sorry', 'forgive', 'proud', 'love', 'care', 'fight', 'argument', 'stay', 'leave', 'hug', 'promise', 'together', 'uncle', 'aunt', 'cousin']
    },
    Social: {
      focus: 'real-world struggle, human empathy, injustice, systemic conflict, and impact',
      missingAdvice: 'Tie personal conflict to a larger community issue, voice, or real-world inequality.',
      signature: ['inequality', 'poverty', 'protest', 'activist', 'discrimination', 'corruption', 'human rights', 'climate', 'environment', 'refugee', 'exploitation', 'education', 'literacy', 'democracy', 'censorship', 'prejudice', 'slum', 'workers', 'farmers', 'unfair'],
      terms: ['hope', 'dream', 'change', 'community', 'people', 'school', 'child', 'future', 'fight', 'struggle', 'justice', 'equal', 'voice', 'courage', 'brave', 'stand', 'rise', 'help', 'save', 'build', 'learn', 'inspire', 'together', 'unity', 'truth', 'freedom', 'overcome', 'respect', 'system', 'crisis', 'society', 'government', 'report', 'percent', '%', 'village', 'city', 'water']
    },
    Commercial: {
      focus: 'instant hook, relatable pain point, product/brand reveal, benefit, and CTA',
      missingAdvice: 'Add a clear viewer problem, crisp brand/product reveal, emotional benefit, and memorable CTA.',
      signature: ['brand', 'product', 'offer', 'discount', 'tagline', 'slogan', 'logo', 'voiceover', 'super', 'cta', 'shop now', 'buy now', 'try free', 'download now', 'introducing', 'order now', 'packshot', 'endcard', 'end slate', 'jingle', 'limited time', 'free trial', 'website'],
      terms: ['problem', 'tired', 'stress', 'busy', 'miss', 'wait', 'waste', 'better', 'fast', 'easy', 'smart', 'fresh', 'new', 'discover', 'imagine', 'transform', 'save', 'free', 'trust', 'care', 'love', 'smile', 'happy', 'proud', 'home', 'family', 'time', 'moment', 'gift', 'celebrate', 'today', 'now', 'try', 'join', 'start', 'choose', 'switch', 'upgrade', 'deserve', 'solution', 'instant', 'effortless', 'brew', 'app', 'store']
    }
  };

  function getCategory(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
  }

  function normalizeGenres(input) {
    if (Array.isArray(input) && input.length) {
      return Array.from(new Set(input.map((g) => String(g).trim()).filter(Boolean)));
    }
    if (typeof input === 'string' && input.trim()) {
      return Array.from(new Set(input.split(/[\/,&+]+/).map((g) => g.trim()).filter(Boolean)));
    }
    return ['Drama'];
  }

  function formatGenres(genres) {
    return normalizeGenres(genres).join(' / ');
  }

  function findProfileKey(gName) {
    const low = String(gName || '').toLowerCase().trim();
    const exact = Object.keys(GENRE_PROFILES).find((k) => k.toLowerCase() === low);
    if (exact) return exact;
    if (/dark|satir|black|iron/.test(low)) return 'Dark Comedy';
    if (/comed|funny|parody|romcom/.test(low)) return 'Comedy';
    if (/horror|slash|ghost|spooky/.test(low)) return 'Horror';
    if (/sci|space|cyber|dystop/.test(low)) return 'Sci-Fi';
    if (/thrill|suspens|noir/.test(low)) return 'Thriller';
    if (/myst|detective|whodunit/.test(low)) return 'Mystery';
    if (/crime|heist|gang|mafia/.test(low)) return 'Crime';
    if (/action|war|martial/.test(low)) return 'Action';
    if (/romanc|love/.test(low)) return 'Romance';
    if (/psych|mind/.test(low)) return 'Psychological';
    if (/fantas|magic|myth/.test(low)) return 'Fantasy';
    if (/famil|domestic/.test(low)) return 'Family';
    if (/social|doc|inspir|aware/.test(low)) return 'Social';
    if (/ad|brand|commerc|promo/.test(low)) return 'Commercial';
    return null;
  }

  function getBlendedGenreProfile(genresInput) {
    const list = normalizeGenres(genresInput);
    const sigSet = new Set();
    const termsSet = new Set();
    const focuses = [];
    const advices = [];
    const matchedKeys = [];

    list.forEach((g) => {
      const key = findProfileKey(g);
      if (key && GENRE_PROFILES[key]) {
        matchedKeys.push(key);
        GENRE_PROFILES[key].signature.forEach((t) => sigSet.add(t));
        GENRE_PROFILES[key].terms.forEach((t) => termsSet.add(t));
        focuses.push(GENRE_PROFILES[key].focus);
        advices.push(GENRE_PROFILES[key].missingAdvice);
      } else {
        GENRE_PROFILES.Drama.terms.forEach((t) => termsSet.add(t));
        focuses.push(`${g.toLowerCase()} story conflict`);
      }
    });

    const hasDark = list.some((g) => /dark|horror|thriller|crime|psych|noir|mystery/i.test(g));
    const hasLight = list.some((g) => /comedy|romance|family|commercial/i.test(g));

    return {
      list,
      matchedKeys: Array.from(new Set(matchedKeys)),
      label: list.join(' / '),
      focus: focuses.slice(0, 2).join(' blended with '),
      missingAdvice: advices[0] || 'Sharpen genre-specific conflict and stakes.',
      signature: Array.from(sigSet),
      terms: Array.from(termsSet),
      isContrastBlend: hasDark && hasLight
    };
  }

  global.WriterAI = global.WriterAI || {};
  global.WriterAI.Categories = {
    CATEGORIES,
    GENRES,
    GENRE_PROFILES,
    getCategory,
    normalizeGenres,
    formatGenres,
    findProfileKey,
    getBlendedGenreProfile
  };
})(window);
