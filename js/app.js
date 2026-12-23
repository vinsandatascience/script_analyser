(function () {
  'use strict';

  const { icon } = window.WriterAI.Icons;
  const { CATEGORIES, GENRES, getCategory, normalizeGenres, formatGenres } = window.WriterAI.Categories;
  const { uid, looksLikeBinaryOrPdf, cleanExtractedText, parseScreenplay, toFountain, toPlainScript, getSceneHeading } = window.WriterAI.Parser;
  const { analyzeScreenplay, detectFromRawText, scoreToGrade } = window.WriterAI.Analyzer;
  const { askGeminiCritique } = window.WriterAI.LLMAgent;
  const Charts = window.WriterAI.Charts;
  const { generateLocalAgentReply } = window.WriterAI.AgentChat;
  const Store = window.WriterAI.Store;

  const BLOCK_TYPES = ['heading', 'action', 'character', 'parenthetical', 'dialogue', 'transition'];
  const NEXT_TYPE_ON_ENTER = {
    heading: 'action',
    action: 'action',
    character: 'dialogue',
    parenthetical: 'dialogue',
    dialogue: 'action',
    transition: 'heading'
  };
  const TYPE_LABELS = {
    heading: 'Heading',
    action: 'Action',
    character: 'Character',
    parenthetical: 'Direction',
    dialogue: 'Dialogue',
    transition: 'Transition'
  };
  const STATUS_LABELS = {
    strong: 'Strong',
    warn: 'Okay',
    lag: 'Slow',
    flaw: 'Needs Fix'
  };

  let state = Store.loadState();
  let selectedCategoryId = 'shortfilm';
  let selectedGenres = ['Drama'];
  let customGenreDraft = '';
  let activeView = state.scripts.length ? 'editor' : 'home';
  let activeSceneIdx = 0;
  let selectedBlock = { sceneIdx: 0, blockIdx: 0 };
  let rawMode = false;
  let dirtySinceAnalysis = false;
  let issueFilter = 'all';
  let simChecked = new Set();
  let pendingUpload = null;
  let undoStack = [];
  let redoStack = [];
  let chatHistory = [];
  let isChatBusy = false;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getScript() {
    if (!state.scripts.length) return null;
    let s = state.scripts.find((x) => x.id === state.activeScriptId);
    if (!s) {
      s = state.scripts[0];
      state.activeScriptId = s.id;
    }
    return s;
  }

  function getReport(scriptId) {
    const id = scriptId || getScript()?.id;
    return id ? state.reports[id] || null : null;
  }

  function getSnapshots(scriptId) {
    const id = scriptId || getScript()?.id;
    return id ? state.snapshots[id] || [] : [];
  }

  function getDecisionMap(scriptId) {
    const id = scriptId || getScript()?.id;
    if (!id) return {};
    if (!state.decisions[id]) state.decisions[id] = {};
    return state.decisions[id];
  }

  function issueKey(iss) {
    return `${iss.dimension}:${iss.category}:${iss.sceneIndex}:${iss.title.slice(0, 28)}`;
  }

  function toast(msg, kind = 'info') {
    const c = $('#toast-container');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    const ic = kind === 'success' ? 'check' : (kind === 'warn' || kind === 'error') ? 'issues' : 'sparkles';
    el.innerHTML = `${icon(ic, '', 16)}<span>${esc(msg)}</span>`;
    c.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = '180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 3400);
  }

  function pushUndo() {
    const script = getScript();
    if (!script) return;
    undoStack.push(JSON.stringify(script.scenes));
    if (undoStack.length > 35) undoStack.shift();
    redoStack = [];
    updateUndoButtons();
  }

  function updateUndoButtons() {
    $('#btn-undo').disabled = undoStack.length === 0;
    $('#btn-redo').disabled = redoStack.length === 0;
  }

  function markDirty() {
    dirtySinceAnalysis = true;
    $('#btn-analyze').classList.add('needs-run');
    Store.saveState(state);
    updateTopbarState();
  }

  function mountStaticIcons() {
    $('#brand-logo-slot').innerHTML = icon('brand', '', 34);
    $('#nav-ico-home').innerHTML = icon('folder', '', 16);
    $('#nav-ico-editor').innerHTML = icon('editor', '', 16);
    $('#nav-ico-graph').innerHTML = icon('graph', '', 16);
    $('#nav-ico-issues').innerHTML = icon('issues', '', 16);
    $('#ico-chat').innerHTML = icon('chat', '', 15);
    $('#ico-analyze').innerHTML = icon('agent', '', 15);
    $('#btn-export-modal').innerHTML = icon('export', '', 18);
    $('#btn-settings-modal').innerHTML = icon('settings', '', 18);
    $('#ico-scenes-title').innerHTML = icon('scene', '', 15);
    $('#btn-add-scene').innerHTML = icon('plus', '', 16);
    $('#btn-add-scene-footer').innerHTML = `${icon('plus', '', 14)}<span>Add Scene</span>`;
    $('#btn-upload-another').innerHTML = `${icon('import', '', 14)}<span>Upload File</span>`;
    $('#btn-undo').innerHTML = icon('undo', '', 16);
    $('#btn-redo').innerHTML = icon('redo', '', 16);
    $('#agent-orb-icon').innerHTML = icon('agent', '', 22);
    $('#suggest-modal-ico').innerHTML = icon('sparkles', '', 15);
    $('#drawer-agent-icon').innerHTML = icon('agent', '', 18);
    $('#chat-send-btn').innerHTML = icon('send', '', 15);
    syncPaperThemeIcon();
  }

  function syncPaperThemeIcon() {
    document.body.classList.toggle('script-dark', Boolean(state.settings.paperDark));
    $('#btn-toggle-paper').innerHTML = icon(state.settings.paperDark ? 'sun' : 'moon', '', 17);
  }

  function updateTopbarState() {
    const script = getScript();
    const report = getReport(script?.id);
    $('#btn-analyze').disabled = !script;
    const badge = $('#nav-issue-badge');
    if (report) {
      const openCount = report.issues.filter((i) => !getDecisionMap(script.id)[issueKey(i)]).length;
      if (openCount > 0) {
        badge.style.display = 'inline-flex';
        badge.textContent = openCount > 99 ? '99' : String(openCount);
      } else {
        badge.style.display = 'none';
      }
    } else {
      badge.style.display = 'none';
    }
  }

  function switchView(view) {
    activeView = view;
    $$('.nav-tab[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    $$('.view-panel').forEach((p) => p.classList.toggle('active', p.id === `view-${view}`));
    updateTopbarState();
    if (view === 'home') renderHome();
    else if (view === 'editor') renderEditorAll();
    else if (view === 'dashboard') renderDashboard();
    else if (view === 'issues') renderIssuesLab();
  }

  function jumpToScene(sceneIdx) {
    const script = getScript();
    if (!script) return;
    activeSceneIdx = Math.max(0, Math.min(script.scenes.length - 1, sceneIdx));
    selectedBlock = { sceneIdx: activeSceneIdx, blockIdx: 0 };
    if (rawMode) setRawMode(false);
    switchView('editor');
    setTimeout(() => {
      document.getElementById(`script-scene-${activeSceneIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  // ===== REAL FILE UPLOAD (PDF, DOCX, TXT, FOUNTAIN) =====
  async function handleFileUpload(file) {
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const allowed = ['pdf', 'docx', 'txt', 'fountain', 'md', 'screenplay'];
    if (!allowed.includes(ext)) {
      toast(`".${ext}" files are not supported. Please upload a PDF, DOCX, TXT, or Fountain file.`, 'error');
      return;
    }

    const overlay = $('#agent-run-overlay');
    $('#progress-title').textContent = `Reading ${file.name}…`;
    $('#progress-sub').textContent = ext === 'pdf'
      ? 'Extracting clean screenplay text from PDF pages'
      : ext === 'docx'
      ? 'Extracting text from Word document'
      : 'Loading script text';
    $('#agent-steps').innerHTML = `
      <div class="agent-step-row running"><span class="step-dot"></span><span>Opening file and reading clean text…</span></div>
    `;
    overlay.classList.add('open');

    try {
      let extractedText = '';

      if (ext === 'pdf' || ext === 'docx') {
        if (window.location.protocol === 'file:') {
          throw new Error('To upload PDF or Word (.docx) files, run WRITER AI with "npm start" and open http://localhost:4173.');
        }
        const res = await fetch('/api/extract', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Filename': encodeURIComponent(file.name)
          },
          body: file
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Could not extract text from this file.');
        }
        extractedText = data.text || '';
      } else {
        extractedText = await file.text();
      }

      if (looksLikeBinaryOrPdf(extractedText)) {
        throw new Error('This file looks like unreadable binary data. Please export a text-based PDF, Word (.docx), or .txt file.');
      }

      const cleaned = cleanExtractedText(extractedText);
      if (!cleaned || cleaned.length < 10) {
        throw new Error('No readable story text was found in this file.');
      }

      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
      const parsedScenes = parseScreenplay(cleaned);
      const id = uid('script');
      const newScript = {
        id,
        title: cleanTitle || 'UPLOADED SCRIPT',
        category: selectedCategoryId,
        genres: [...selectedGenres],
        genre: formatGenres(selectedGenres),
        logline: '',
        uploadedAt: new Date().toISOString(),
        sourceFile: file.name,
        scenes: parsedScenes
      };

      state.scripts.unshift(newScript);
      state.activeScriptId = id;
      activeSceneIdx = 0;
      selectedBlock = { sceneIdx: 0, blockIdx: 0 };
      undoStack = [];
      redoStack = [];
      chatHistory = [];
      dirtySinceAnalysis = false;
      Store.saveState(state);

      overlay.classList.remove('open');
      toast(`Loaded "${newScript.title}" — analyzing as ${getCategory(selectedCategoryId).name} · ${newScript.genre}`, 'success');
      await runEvaluationPipeline();
    } catch (err) {
      overlay.classList.remove('open');
      toast(err.message || 'Could not read that file.', 'error');
    }
  }

  function openUploadSuggestModal(data) {
    pendingUpload = {
      ...data,
      chosenCatId: data.detection.suggestedCategory.id,
      chosenGenres: [...data.detection.suggestedGenres]
    };

    const renderSuggestBody = () => {
      const p = pendingUpload;
      const d = p.detection;
      const priorLabel = formatGenres(selectedGenres);
      const priorCat = getCategory(selectedCategoryId);
      const diffGenre = p.chosenGenres.map((x) => x.toLowerCase()).sort().join('|') !== selectedGenres.map((x) => x.toLowerCase()).sort().join('|');
      const diffCat = d.suggestedCategory.id !== selectedCategoryId;

      $('#suggest-modal-body').innerHTML = `
        <div style="font-size:13px;color:var(--text-secondary);line-height:1.5;">
          Read <strong>${esc(p.fileName)}</strong> (${p.scenes.length} scene${p.scenes.length === 1 ? '' : 's'} · ${d.totalWords} words).
          Here is what WRITER AI detected from your story:
        </div>

        ${(diffGenre || diffCat) ? `
          <div class="fit-alert-banner partial" style="padding:10px 13px;font-size:12.5px;">
            <div>
              <strong>Suggestion:</strong> Earlier you picked <em>${esc(priorCat.name)} · ${esc(priorLabel)}</em>.
              Your script reads strongest as <strong>${esc(d.suggestedCategory.name)} · ${esc(d.suggestedGenres.join(' / '))}</strong>.
            </div>
          </div>
        ` : `
          <div class="fit-alert-banner apt" style="padding:10px 13px;font-size:12.5px;">
            <div><strong>✓ Great match!</strong> Your script lines up well with <strong>${esc(d.suggestedCategory.name)} · ${esc(d.suggestedGenres.join(' / '))}</strong>.</div>
          </div>
        `}

        <div>
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:8px;">Suggested Genres <span style="font-weight:500;color:var(--text-muted);">(click to toggle)</span></div>
          <div class="genre-chips-row">
            ${d.dnaTop.map((g) => {
              const active = p.chosenGenres.includes(g.genre);
              return `<button type="button" class="genre-chip ${active ? 'active' : ''}" data-sug-genre="${esc(g.genre)}">${active ? '✓ ' : ''}${esc(g.genre)} <span style="opacity:0.75;font-size:10.5px;">${g.score}%</span></button>`;
            }).join('')}
          </div>
        </div>

        <div>
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:8px;">Suggested Category</div>
          <div style="display:flex;flex-wrap:wrap;gap:7px;">
            ${CATEGORIES.map((c) => {
              const isAct = p.chosenCatId === c.id;
              const isRec = d.suggestedCategory.id === c.id;
              return `<button type="button" class="genre-chip ${isAct ? 'active' : ''}" data-sug-cat="${c.id}">${icon(c.icon, '', 14)} ${esc(c.name)}${isRec ? ' ★' : ''}</button>`;
            }).join('')}
          </div>
        </div>
      `;

      $('#suggest-modal-body').querySelectorAll('[data-sug-genre]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const g = btn.dataset.sugGenre;
          if (p.chosenGenres.includes(g)) {
            if (p.chosenGenres.length > 1) p.chosenGenres = p.chosenGenres.filter((x) => x !== g);
            else toast('Keep at least one genre selected.', 'info');
          } else {
            p.chosenGenres = [...p.chosenGenres, g];
          }
          renderSuggestBody();
        });
      });

      $('#suggest-modal-body').querySelectorAll('[data-sug-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          p.chosenCatId = btn.dataset.sugCat;
          renderSuggestBody();
        });
      });

      $('#btn-suggest-keep-mine').textContent = `Keep ${priorCat.shortName} · ${priorLabel}`;
      $('#btn-suggest-apply').innerHTML = `${icon('agent', '', 15)} Analyze as ${esc(formatGenres(p.chosenGenres))}`;
    };

    renderSuggestBody();
    openModal('suggest-modal');
  }

  async function finalizeUploadedScript(catId, genresArr) {
    if (!pendingUpload) return;
    const p = pendingUpload;
    pendingUpload = null;
    closeModal('suggest-modal');

    const finalGenres = normalizeGenres(genresArr);
    selectedCategoryId = catId;
    selectedGenres = [...finalGenres];

    const id = uid('script');
    const newScript = {
      id,
      title: p.title,
      category: catId,
      genres: finalGenres,
      genre: formatGenres(finalGenres),
      logline: '',
      uploadedAt: new Date().toISOString(),
      sourceFile: p.fileName,
      scenes: p.scenes
    };

    state.scripts.unshift(newScript);
    state.activeScriptId = id;
    activeSceneIdx = 0;
    selectedBlock = { sceneIdx: 0, blockIdx: 0 };
    undoStack = [];
    redoStack = [];
    chatHistory = [];
    dirtySinceAnalysis = false;
    Store.saveState(state);

    toast(`Loaded "${newScript.title}" as ${getCategory(catId).name} · ${newScript.genre}`, 'success');
    await runEvaluationPipeline();
  }

  // ===== VIEW 1: CLEAN HOME & UPLOAD =====
  function renderHome() {
    const root = $('#home-content');
    const savedHtml = state.scripts.length ? `
      <div class="my-scripts-section">
        <div class="my-scripts-head">
          <h3>Your Scripts (${state.scripts.length})</h3>
        </div>
        <div class="my-scripts-list">
          ${state.scripts.map((s) => {
            const rep = getReport(s.id);
            const cat = getCategory(s.category || 'shortfilm');
            const isAct = s.id === state.activeScriptId;
            return `
              <div class="saved-script-card ${isAct ? 'active' : ''}" data-open-id="${esc(s.id)}">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <span class="cat-icon-box" style="--cat-color:${cat.color};--cat-soft:${cat.softBg};--cat-border:${cat.borderColor};width:30px;height:30px;border-radius:8px;">${icon(cat.icon, '', 16)}</span>
                    <div style="font-family:var(--font-display);font-size:14.5px;font-weight:700;overflow-wrap:break-word;">${esc(s.title)}</div>
                  </div>
                  <button class="mini-act-btn danger" data-del-id="${esc(s.id)}" title="Remove script">${icon('trash', '', 14)}</button>
                </div>
                <div style="font-size:12px;color:var(--text-secondary);">
                  ${esc(cat.name)} · ${esc(formatGenres(s.genres || s.genre || 'Drama'))} · ${s.scenes.length} scene${s.scenes.length === 1 ? '' : 's'}
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;">
                  ${rep
                    ? `<span class="scene-status-pill ${rep.verdict.tier === 'strong' ? 'strong' : rep.verdict.tier === 'mid' ? 'warn' : 'flaw'}">Score: ${rep.overallScore}/100 (${esc(rep.grade)})</span>`
                    : `<span class="scene-status-pill pending">Not Analyzed</span>`}
                  <span style="font-size:12px;font-weight:600;color:var(--brand);">Open →</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    const allChipGenres = Array.from(new Set([...GENRES, ...selectedGenres]));
    root.innerHTML = `
      <div class="home-hero">
        <div class="home-hero-logo">${icon('brand', '', 60)}</div>
        <h1>Evaluate &amp; Improve Your Story</h1>
        <p>Pick your <strong>Category</strong> and one or more <strong>Genres</strong> (like <em>Dark Comedy / Drama</em>), then upload your script. WRITER AI imagines each scene visually to evaluate conflict, flaws, and pacing.</p>
      </div>

      <!-- STEP 1: NEAT CATEGORY CARDS & MULTI-GENRE PICKER -->
      <div class="category-section">
        <div class="category-section-head">
          <div class="step-label"><span class="step-num">1</span> Choose Category</div>
        </div>

        <div class="category-grid">
          ${CATEGORIES.map((c) => `
            <button type="button" class="cat-card ${c.id === selectedCategoryId ? 'selected' : ''}" data-cat-id="${c.id}"
                    style="--cat-color:${c.color};--cat-soft:${c.softBg};--cat-border:${c.borderColor};">
              <div class="cat-card-top">
                <span class="cat-icon-box">${icon(c.icon, '', 19)}</span>
                <span class="cat-time-tag">${esc(c.targetTime)}</span>
              </div>
              <div class="cat-card-name">${esc(c.name)}</div>
              <div class="cat-card-desc">${esc(c.description)}</div>
            </button>
          `).join('')}
        </div>

        <div class="multi-genre-box">
          <div class="multi-genre-header">
            <span style="color:var(--text-secondary);font-weight:600;">Choose Genres <span style="color:var(--text-muted);font-weight:500;">(select one or more)</span></span>
            <span class="multi-genre-selected-label">${esc(formatGenres(selectedGenres))}</span>
          </div>
          <div class="genre-chips-row">
            ${allChipGenres.map((g) => `
              <button type="button" class="genre-chip ${selectedGenres.includes(g) ? 'active' : ''}" data-genre-chip="${esc(g)}">${selectedGenres.includes(g) ? '✓ ' : ''}${esc(g)}</button>
            `).join('')}
            <form class="custom-genre-form" id="home-custom-genre-form">
              <input class="custom-genre-input" id="home-custom-genre-input" placeholder="+ Custom genre" value="${esc(customGenreDraft)}" />
              <button type="submit" class="custom-genre-add">Add</button>
            </form>
          </div>
        </div>
      </div>

      <!-- STEP 2: UPLOAD -->
      <div class="category-section">
        <div class="category-section-head">
          <div class="step-label"><span class="step-num">2</span> Upload Script <span style="color:var(--text-muted);font-weight:600;">(${esc(getCategory(selectedCategoryId).name)} · ${esc(formatGenres(selectedGenres))})</span></div>
        </div>
        <label class="upload-dropzone" id="home-dropzone">
          <input type="file" id="home-file-input" accept=".pdf,.docx,.txt,.fountain,.md,.screenplay" />
          <div class="upload-icon-circle">${icon('import', '', 28)}</div>
          <h2>Click to Upload Your Script</h2>
          <p>or drag and drop a file right here</p>
          <div class="format-badges">
            <span class="fmt-badge">PDF (.pdf)</span>
            <span class="fmt-badge">Word (.docx)</span>
            <span class="fmt-badge">Fountain (.fountain)</span>
            <span class="fmt-badge">Text (.txt)</span>
          </div>
        </label>
      </div>

      <div class="home-alt-actions">
        <button class="btn btn-secondary" id="home-btn-paste">${icon('paste', '', 16)} Paste Script Text</button>
        <button class="btn btn-secondary" id="home-btn-new">${icon('plus', '', 16)} Write From Scratch</button>
      </div>

      <div class="home-features-strip">
        <div class="home-feature-card">
          <span class="icon-badge conflict" style="width:30px;height:30px;">${icon('conflict', '', 16)}</span>
          <strong>Scene Imagination</strong>
          <span>Visualizes mood, staging &amp; contrast — not just words.</span>
        </div>
        <div class="home-feature-card">
          <span class="icon-badge flaws" style="width:30px;height:30px;">${icon('flaws', '', 16)}</span>
          <strong>Multi-Genre Check</strong>
          <span>Scores blends like Dark Comedy / Drama fairly.</span>
        </div>
        <div class="home-feature-card">
          <span class="icon-badge lags" style="width:30px;height:30px;">${icon('lags', '', 16)}</span>
          <strong>Slow Parts (Lags)</strong>
          <span>Detects dragging sections scaled to your category.</span>
        </div>
        <div class="home-feature-card">
          <span class="icon-badge score" style="width:30px;height:30px;">${icon('score', '', 16)}</span>
          <strong>Score &amp; Graphs</strong>
          <span>Clear 0–100 score and interactive scene graphs.</span>
        </div>
      </div>

      ${savedHtml}
    `;

    root.querySelectorAll('.cat-card').forEach((card) => {
      card.addEventListener('click', () => {
        selectedCategoryId = card.dataset.catId;
        if (selectedCategoryId === 'adfilm' && selectedGenres.length === 1 && selectedGenres[0] === 'Drama') selectedGenres = ['Commercial'];
        else if (selectedCategoryId === 'documentary' && selectedGenres.length === 1 && selectedGenres[0] === 'Drama') selectedGenres = ['Social'];
        renderHome();
      });
    });

    root.querySelectorAll('[data-genre-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const g = chip.dataset.genreChip;
        if (selectedGenres.includes(g)) {
          if (selectedGenres.length > 1) selectedGenres = selectedGenres.filter((x) => x !== g);
          else toast('Keep at least one genre selected.', 'info');
        } else {
          selectedGenres = [...selectedGenres, g];
        }
        renderHome();
      });
    });

    $('#home-custom-genre-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = $('#home-custom-genre-input').value.trim();
      if (!val) return;
      const parts = normalizeGenres(val);
      parts.forEach((p) => { if (!selectedGenres.includes(p)) selectedGenres.push(p); });
      customGenreDraft = '';
      renderHome();
    });

    const dz = $('#home-dropzone');
    const fi = $('#home-file-input');
    fi.addEventListener('change', (e) => {
      if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
      fi.value = '';
    });
    dz.addEventListener('dragover', (e) => {
      e.preventDefault();
      dz.classList.add('dragging');
    });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragging'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragging');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFileUpload(file);
    });

    $('#home-btn-paste').addEventListener('click', () => {
      $('#imp-category').value = selectedCategoryId;
      $('#imp-genre').value = formatGenres(selectedGenres);
      openModal('paste-modal');
    });
    $('#home-btn-new').addEventListener('click', createBlankScript);

    root.querySelectorAll('.saved-script-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-id]')) return;
        state.activeScriptId = card.dataset.openId;
        activeSceneIdx = 0;
        chatHistory = [];
        dirtySinceAnalysis = false;
        Store.saveState(state);
        switchView('editor');
      });
    });

    root.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.delId;
        state.scripts = state.scripts.filter((s) => s.id !== id);
        delete state.reports[id];
        delete state.snapshots[id];
        delete state.decisions[id];
        if (state.activeScriptId === id) {
          state.activeScriptId = state.scripts[0]?.id || null;
        }
        Store.saveState(state);
        updateTopbarState();
        renderHome();
        toast('Script removed', 'info');
      });
    });
  }

  function createBlankScript() {
    const id = uid('script');
    const blank = {
      id,
      title: 'UNTITLED SCRIPT',
      category: selectedCategoryId,
      genres: [...selectedGenres],
      genre: formatGenres(selectedGenres),
      logline: '',
      uploadedAt: new Date().toISOString(),
      scenes: [
        {
          id: uid('sc'),
          blocks: [
            { id: uid('bl'), type: 'heading', text: 'INT. LOCATION - DAY' },
            { id: uid('bl'), type: 'action', text: '' }
          ]
        }
      ]
    };
    state.scripts.unshift(blank);
    state.activeScriptId = id;
    activeSceneIdx = 0;
    undoStack = [];
    redoStack = [];
    dirtySinceAnalysis = true;
    Store.saveState(state);
    switchView('editor');
    focusBlock(0, 1);
  }

  // ===== VIEW 2: CLEAN 2-COLUMN EDITOR =====
  function renderEmptyPrompt(container, title, msg) {
    container.innerHTML = `
      <div class="empty-hero" style="max-width:640px;margin:20px auto;">
        <div style="width:60px;height:60px;margin-bottom:4px;">${icon('agent', '', 60)}</div>
        <h2>${esc(title)}</h2>
        <p>${esc(msg)}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
          <button class="btn-analyze" data-go-home="1">${icon('import', '', 15)} Upload Your Script</button>
          <button class="btn btn-secondary" data-go-paste="1">${icon('paste', '', 15)} Paste Text</button>
        </div>
      </div>
    `;
    container.querySelector('[data-go-home]')?.addEventListener('click', () => switchView('home'));
    container.querySelector('[data-go-paste]')?.addEventListener('click', () => openModal('paste-modal'));
  }

  function renderEditorAll() {
    const script = getScript();
    if (!script) {
      $('#editor-workspace').style.display = 'none';
      $('#editor-empty-state').style.display = 'block';
      renderEmptyPrompt($('#editor-empty-state'), 'No Script Loaded Yet', 'Upload a PDF, Word (.docx), or text script on Home — or paste your story to start editing.');
      return;
    }
    $('#editor-workspace').style.display = 'grid';
    $('#editor-empty-state').style.display = 'none';
    renderSceneList();
    renderScriptPaper();
    updateTopbarState();
    updateUndoButtons();
  }

  function renderSceneList() {
    const script = getScript();
    const report = getReport(script.id);
    const list = $('#scene-list');
    $('#scenes-sidebar-label').textContent = `Scenes (${script.scenes.length})`;

    list.innerHTML = script.scenes.map((sc, idx) => {
      const heading = getSceneHeading(sc, idx);
      const m = report?.sceneMetrics?.[idx];
      const pillCls = m ? m.status : 'pending';
      const pillText = m ? (m.isDeadZone ? 'Slow' : STATUS_LABELS[m.status] || 'Okay') : 'Ready';
      const isActive = idx === activeSceneIdx;

      return `
        <div class="scene-card ${isActive ? 'active' : ''}" data-scene-idx="${idx}">
          <div class="scene-card-top">
            <span class="scene-num">Scene ${idx + 1}</span>
            <span class="scene-status-pill ${pillCls}">${pillText}</span>
          </div>
          <div class="scene-heading-preview">${esc(heading)}</div>
          <div class="scene-card-sub">
            ${m
              ? `${esc(m.act)} · ${m.estMinutes} min${m.issueCount ? ` · ${m.issueCount} issue${m.issueCount > 1 ? 's' : ''}` : ''}`
              : `${sc.blocks.length} lines`}
          </div>
          <div class="scene-actions-row">
            <button class="mini-act-btn" data-act="up" data-idx="${idx}" title="Move up" ${idx === 0 ? 'disabled' : ''}>${icon('arrowUp', '', 13)}</button>
            <button class="mini-act-btn" data-act="down" data-idx="${idx}" title="Move down" ${idx === script.scenes.length - 1 ? 'disabled' : ''}>${icon('arrowDown', '', 13)}</button>
            <button class="mini-act-btn danger" data-act="del" data-idx="${idx}" title="Delete scene" style="margin-left:auto" ${script.scenes.length <= 1 ? 'disabled' : ''}>${icon('trash', '', 13)}</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.scene-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.mini-act-btn')) return;
        activeSceneIdx = Number(card.dataset.sceneIdx);
        renderSceneList();
        document.getElementById(`script-scene-${activeSceneIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    list.querySelectorAll('.mini-act-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.idx);
        const act = btn.dataset.act;
        pushUndo();
        const scenes = script.scenes;
        if (act === 'up' && idx > 0) {
          [scenes[idx - 1], scenes[idx]] = [scenes[idx], scenes[idx - 1]];
          activeSceneIdx = idx - 1;
        } else if (act === 'down' && idx < scenes.length - 1) {
          [scenes[idx + 1], scenes[idx]] = [scenes[idx], scenes[idx + 1]];
          activeSceneIdx = idx + 1;
        } else if (act === 'del' && scenes.length > 1) {
          scenes.splice(idx, 1);
          activeSceneIdx = Math.max(0, Math.min(idx, scenes.length - 1));
          toast('Scene deleted', 'info');
        }
        markDirty();
        renderEditorAll();
      });
    });
  }

  function autoResize(el) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  function syncFormatPills() {
    const script = getScript();
    const bl = script?.scenes[selectedBlock.sceneIdx]?.blocks?.[selectedBlock.blockIdx];
    $$('#format-pills .fmt-pill').forEach((p) => {
      p.classList.toggle('active', Boolean(bl && p.dataset.type === bl.type));
    });
  }

  function placeholderFor(type) {
    return {
      heading: 'INT. LOCATION - DAY',
      action: 'Describe what happens in the scene…',
      character: 'CHARACTER NAME',
      parenthetical: '(tone or small action)',
      dialogue: 'What the character says…',
      transition: 'CUT TO:'
    }[type] || '';
  }

  function renderScriptPaper() {
    const script = getScript();
    const report = getReport(script.id);
    const paper = $('#script-paper');

    const curCat = getCategory(script.category || 'shortfilm');
    const curGenres = formatGenres(script.genres || script.genre || 'Drama');
    const titleHtml = `
      <div class="script-title-header">
        <input class="script-title-input" id="paper-title-input" value="${esc(script.title)}" placeholder="Script Title" aria-label="Script title" />
        <textarea class="script-logline-input" id="paper-logline-input" rows="1" placeholder="Optional short summary (one sentence about your story)…" aria-label="Short summary">${esc(script.logline || '')}</textarea>
        <div class="script-cat-bar">
          <label class="inline-meta-chip">
            ${icon(curCat.icon, '', 14)}
            <select id="paper-category-select" aria-label="Script category">
              ${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === curCat.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </label>
          <label class="inline-meta-chip">
            <span>Genres:</span>
            <input id="paper-genres-input" value="${esc(curGenres)}" placeholder="Dark Comedy / Drama" style="background:transparent;border:none;color:inherit;font-weight:700;font-size:12px;width:165px;" />
          </label>
        </div>
      </div>
    `;

    const scenesHtml = script.scenes.map((sc, sIdx) => {
      const m = report?.sceneMetrics?.[sIdx];
      const badges = [];
      if (m) {
        if (m.isDeadZone) badges.push(`<span class="paper-chip lag" data-jump-issues="lag">Slow Section</span>`);
        if (m.conflictScore < 40) badges.push(`<span class="paper-chip conflict" data-jump-issues="conflict">Low Conflict</span>`);
        else if (m.conflictScore >= 72) badges.push(`<span class="paper-chip strong">Strong Conflict</span>`);
        if (m.flawCount > 0) badges.push(`<span class="paper-chip flaw" data-jump-issues="flaw">${m.flawCount} Flaw${m.flawCount > 1 ? 's' : ''}</span>`);
      }

      const blocksHtml = sc.blocks.map((bl, bIdx) => {
        const isSel = selectedBlock.sceneIdx === sIdx && selectedBlock.blockIdx === bIdx;
        return `
          <div class="script-block ${isSel ? 'selected-block' : ''}" data-type="${esc(bl.type)}" data-s="${sIdx}" data-b="${bIdx}">
            <span class="block-type-pill">${TYPE_LABELS[bl.type] || 'Action'}</span>
            <textarea class="script-block-input" rows="1" data-s="${sIdx}" data-b="${bIdx}" placeholder="${placeholderFor(bl.type)}">${esc(bl.text)}</textarea>
            <button class="block-del-btn" data-del-s="${sIdx}" data-del-b="${bIdx}" title="Remove line">${icon('x', '', 13)}</button>
          </div>
        `;
      }).join('');

      return `
        <article class="script-scene-section ${sIdx === activeSceneIdx ? 'highlighted-scene' : ''} ${m?.isDeadZone ? 'deadzone-scene' : ''}" id="script-scene-${sIdx}">
          <div class="scene-gutter-meta">
            <span><strong>Scene ${sIdx + 1}</strong>${m ? ` · ${esc(m.act)} · ${m.estMinutes} min` : ''}</span>
            <div class="scene-gutter-badges">${badges.join('')}</div>
          </div>
          ${blocksHtml}
          <div class="add-block-bar">
            <button class="add-block-chip" data-add-s="${sIdx}" data-add-type="action">+ Action</button>
            <button class="add-block-chip" data-add-s="${sIdx}" data-add-type="character">+ Dialogue</button>
            <button class="add-block-chip" data-add-s="${sIdx}" data-add-type="parenthetical">+ Direction</button>
            <button class="add-block-chip" data-add-s="${sIdx}" data-add-type="transition">+ Transition</button>
          </div>
        </article>
      `;
    }).join('');

    paper.innerHTML = titleHtml + scenesHtml;

    $('#paper-title-input').addEventListener('input', (e) => {
      script.title = e.target.value;
      markDirty();
    });
    const lIn = $('#paper-logline-input');
    autoResize(lIn);
    lIn.addEventListener('input', () => {
      script.logline = lIn.value;
      autoResize(lIn);
      markDirty();
    });
    $('#paper-category-select').addEventListener('change', (e) => {
      script.category = e.target.value;
      selectedCategoryId = e.target.value;
      markDirty();
      toast(`Category set to ${getCategory(script.category).name} — click Analyze Script to re-score`, 'info');
      renderScriptPaper();
    });
    $('#paper-genres-input').addEventListener('change', (e) => {
      script.genres = normalizeGenres(e.target.value);
      script.genre = formatGenres(script.genres);
      selectedGenres = [...script.genres];
      e.target.value = script.genre;
      markDirty();
      toast(`Genres set to ${script.genre} — click Analyze Script to re-score`, 'info');
    });

    paper.querySelectorAll('.script-block-input').forEach((ta) => {
      autoResize(ta);
      const sIdx = Number(ta.dataset.s);
      const bIdx = Number(ta.dataset.b);

      ta.addEventListener('focus', () => {
        activeSceneIdx = sIdx;
        selectedBlock = { sceneIdx: sIdx, blockIdx: bIdx };
        paper.querySelectorAll('.script-block.selected-block').forEach((n) => n.classList.remove('selected-block'));
        ta.closest('.script-block')?.classList.add('selected-block');
        paper.querySelectorAll('.script-scene-section.highlighted-scene').forEach((n) => n.classList.remove('highlighted-scene'));
        ta.closest('.script-scene-section')?.classList.add('highlighted-scene');
        syncFormatPills();
        renderSceneList();
      });

      ta.addEventListener('input', () => {
        script.scenes[sIdx].blocks[bIdx].text = ta.value;
        autoResize(ta);
        if (script.scenes[sIdx].blocks[bIdx].type === 'heading') renderSceneList();
        markDirty();
      });

      ta.addEventListener('keydown', (e) => {
        const bl = script.scenes[sIdx].blocks[bIdx];
        if (e.key === 'Tab') {
          e.preventDefault();
          pushUndo();
          const cur = BLOCK_TYPES.indexOf(bl.type);
          bl.type = BLOCK_TYPES[(cur + (e.shiftKey ? BLOCK_TYPES.length - 1 : 1)) % BLOCK_TYPES.length];
          markDirty();
          renderScriptPaper();
          focusBlock(sIdx, bIdx);
        } else if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          pushUndo();
          const nextType = NEXT_TYPE_ON_ENTER[bl.type] || 'action';
          if (nextType === 'heading' && bl.type === 'transition') {
            script.scenes.splice(sIdx + 1, 0, {
              id: uid('sc'),
              blocks: [{ id: uid('bl'), type: 'heading', text: 'INT. NEW LOCATION - DAY' }]
            });
            markDirty();
            renderEditorAll();
            focusBlock(sIdx + 1, 0);
          } else {
            script.scenes[sIdx].blocks.splice(bIdx + 1, 0, { id: uid('bl'), type: nextType, text: '' });
            markDirty();
            renderScriptPaper();
            focusBlock(sIdx, bIdx + 1);
          }
        } else if (e.key === 'Backspace' && ta.value === '' && script.scenes[sIdx].blocks.length > 1) {
          e.preventDefault();
          pushUndo();
          script.scenes[sIdx].blocks.splice(bIdx, 1);
          markDirty();
          renderScriptPaper();
          focusBlock(sIdx, Math.max(0, bIdx - 1));
        }
      });
    });

    paper.querySelectorAll('.block-del-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sIdx = Number(btn.dataset.delS);
        const bIdx = Number(btn.dataset.delB);
        if (script.scenes[sIdx].blocks.length <= 1) {
          toast('Keep at least one line in each scene.', 'warn');
          return;
        }
        pushUndo();
        script.scenes[sIdx].blocks.splice(bIdx, 1);
        markDirty();
        renderEditorAll();
      });
    });

    paper.querySelectorAll('.add-block-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const sIdx = Number(chip.dataset.addS);
        const type = chip.dataset.addType;
        pushUndo();
        const sc = script.scenes[sIdx];
        if (type === 'character') {
          sc.blocks.push({ id: uid('bl'), type: 'character', text: '' });
          sc.blocks.push({ id: uid('bl'), type: 'dialogue', text: '' });
          markDirty();
          renderScriptPaper();
          focusBlock(sIdx, sc.blocks.length - 2);
        } else {
          sc.blocks.push({ id: uid('bl'), type, text: type === 'transition' ? 'CUT TO:' : '' });
          markDirty();
          renderScriptPaper();
          focusBlock(sIdx, sc.blocks.length - 1);
        }
      });
    });

    paper.querySelectorAll('[data-jump-issues]').forEach((chip) => {
      chip.addEventListener('click', () => {
        issueFilter = chip.dataset.jumpIssues;
        switchView('issues');
      });
    });

    syncFormatPills();
  }

  function focusBlock(sIdx, bIdx) {
    selectedBlock = { sceneIdx: sIdx, blockIdx: bIdx };
    const ta = document.querySelector(`.script-block-input[data-s="${sIdx}"][data-b="${bIdx}"]`);
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  }

  function setRawMode(on) {
    rawMode = on;
    const script = getScript();
    $('#script-paper').style.display = on ? 'none' : 'block';
    $('#raw-editor-wrap').style.display = on ? 'flex' : 'none';
    $('#btn-toggle-raw').textContent = on ? 'Formatted View' : 'Plain Text';
    if (on && script) $('#raw-textarea').value = toPlainScript(script);
  }

  // ===== VIEW 3: GRAPHS & SCORE =====
  function renderDashboard() {
    const script = getScript();
    const root = $('#dashboard-content');
    if (!script) {
      renderEmptyPrompt(root, 'Upload a Script to See Graphs', 'Once you upload a PDF, Word (.docx), or text script, WRITER AI builds your score, conflict arc, flaw breakdown, and pacing charts automatically.');
      return;
    }

    const report = getReport(script.id);
    if (!report) {
      root.innerHTML = `
        <div class="empty-hero">
          <div style="width:64px;height:64px;">${icon('agent', '', 64)}</div>
          <h2>Ready to Analyze “${esc(script.title)}”</h2>
          <p>Click <strong>Analyze Script</strong> to measure conflict, find flaws and slow parts, and generate interactive graphs.</p>
          <button class="btn-analyze" id="empty-run-btn">${icon('agent', '', 16)} Analyze Script</button>
        </div>
      `;
      $('#empty-run-btn')?.addEventListener('click', runEvaluationPipeline);
      return;
    }

    const t = report.totals;
    const snaps = getSnapshots(script.id);
    const prevSnap = snaps.length >= 2 ? snaps[1] : null;
    const scoreDelta = prevSnap ? report.overallScore - prevSnap.overallScore : null;
    const selMetric = report.sceneMetrics[activeSceneIdx] || report.sceneMetrics[0];

    const repCat = getCategory(script.category || report.categoryId || 'shortfilm');
    const repGenre = formatGenres(script.genres || report.genres || script.genre || report.genre || 'Drama');
    const cfg = report.chartConfig || {
      title: repCat.chartTitle,
      sub: repCat.chartSub,
      curveLabel: repCat.curveLabel,
      idealCurveLabel: repCat.idealCurveLabel
    };
    const fitBannerHtml = `
      <div class="fit-alert-banner apt">
        <div>
          <strong>Analyzing as: ${esc(repCat.name)} · ${esc(repGenre)}</strong> —
          All conflict, flaws, pacing, and scene visualizations are evaluated specifically for your chosen category &amp; genre(s).
          <span style="opacity:0.85;">(Tip: add a Gemini API key in Settings for deep semantic AI reading of any style or language.)</span>
        </div>
      </div>`;

    root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
        <div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span class="cat-icon-box" style="--cat-color:${repCat.color};--cat-soft:${repCat.softBg};--cat-border:${repCat.borderColor};width:34px;height:34px;">${icon(repCat.icon, '', 18)}</span>
            <h1 style="font-family:var(--font-display);font-size:22px;margin:0;">${esc(script.title)}</h1>
            <span class="scene-act-tag" style="font-size:11.5px;padding:3px 9px;">${esc(repCat.name)}</span>
            <span class="scene-act-tag" style="font-size:11.5px;padding:3px 9px;background:var(--brand-soft);color:var(--brand);">${esc(repGenre)}</span>
          </div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">${t.scenes} scenes · about ${t.estMinutes} min · ${t.words} words · Visual feel: <strong style="color:#c7d2fe">${report.visualScore || 65}/100</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <div class="genre-picker-inline">
            <select id="dash-cat-switch" class="genre-select" aria-label="Change category">
              ${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === repCat.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
            <span style="color:var(--text-muted)">·</span>
            <input id="dash-genre-input" value="${esc(repGenre)}" title="Separate multiple genres with /" placeholder="Dark Comedy / Drama" style="background:transparent;border:none;color:var(--text-primary);font-weight:700;font-size:12.5px;width:155px;" />
          </div>
          <button class="btn btn-secondary btn-sm" id="dash-view-issues">${icon('issues', '', 14)} View Fixes (${t.issueCount})</button>
          ${dirtySinceAnalysis ? `<button class="btn-analyze" id="dash-rerun" style="padding:7px 14px;font-size:12px;">${icon('agent', '', 14)} Re-Analyze</button>` : ''}
        </div>
      </div>

      ${fitBannerHtml}

      <div class="score-hero-grid">
        <div class="card gauge-card">
          <div id="chart-gauge"></div>
          <div class="verdict-pill ${report.verdict.tier}">${icon('decision', '', 14)} ${esc(report.verdict.code)}</div>
          <div style="font-size:12.5px;color:var(--text-secondary);margin-top:6px;">${esc(report.verdict.label)}</div>
        </div>

        <div class="kpi-right-col">
          <div class="kpi-strip">
            <div class="kpi-card">
              <div class="kpi-top"><span class="kpi-label">Conflict</span><span class="icon-badge conflict" style="width:28px;height:28px;border-radius:8px;">${icon('conflict', '', 15)}</span></div>
              <div class="kpi-value tabular" style="color:#fb7185">${t.conflictScore}<span style="font-size:14px;color:var(--text-muted)">/100</span></div>
              <div class="kpi-foot">${t.conflictIssueCount} weak scene${t.conflictIssueCount === 1 ? '' : 's'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-top"><span class="kpi-label">Flaws Found</span><span class="icon-badge flaws" style="width:28px;height:28px;border-radius:8px;">${icon('flaws', '', 15)}</span></div>
              <div class="kpi-value tabular" style="color:#d8b4fe">${t.flawCount}</div>
              <div class="kpi-foot">${t.criticalCount} high priority</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-top"><span class="kpi-label">Slow Parts (Lag)</span><span class="icon-badge lags" style="width:28px;height:28px;border-radius:8px;">${icon('lags', '', 15)}</span></div>
              <div class="kpi-value tabular" style="color:#7dd3fc">${t.lagScore}%</div>
              <div class="kpi-foot">${t.deadZoneCount} slow section${t.deadZoneCount === 1 ? '' : 's'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-top"><span class="kpi-label">Pacing</span><span class="icon-badge score" style="width:28px;height:28px;border-radius:8px;">${icon('pacing', '', 15)}</span></div>
              <div class="kpi-value tabular" style="color:#34d399">${t.pacingScore}<span style="font-size:14px;color:var(--text-muted)">/100</span></div>
              <div class="kpi-foot">${t.dialoguePct}% dialogue</div>
            </div>
          </div>

          <div class="card exec-summary-card">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="icon-badge agent" style="width:28px;height:28px;border-radius:8px;">${icon('agent', '', 15)}</span>
              <strong style="font-family:var(--font-display);font-size:14px;">Summary &amp; Next Step</strong>
            </div>
            <p class="exec-summary-text">${esc(report.summary)}</p>
            <div class="exec-decision-row">
              <span class="decision-chip">${icon('target', '', 13)} <strong>Best Next Step:</strong> ${esc(report.verdict.action)}</span>
              <span class="decision-chip">${icon('flag', '', 13)} <strong>Strongest:</strong> Scene ${report.strongestScene.index + 1}</span>
              <span class="decision-chip">${icon('issues', '', 13)} <strong>Fix First:</strong> Scene ${report.weakestScene.index + 1}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="charts-row-main">
        <div class="card">
          <div class="card-header">
            <div class="card-title-group">
              <span class="cat-icon-box" style="--cat-color:${repCat.color};--cat-soft:${repCat.softBg};--cat-border:${repCat.borderColor};">${icon(repCat.icon, '', 18)}</span>
              <div>
                <h3>${esc(cfg.title)}</h3>
                <div class="card-sub">${esc(cfg.sub)}</div>
              </div>
            </div>
          </div>
          <div class="chart-container" id="chart-tension-arc"></div>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-line" style="background:linear-gradient(90deg,${repCat.color},#f43f5e,#10b981);height:3px;"></span> ${esc(cfg.curveLabel)}</span>
            <span class="legend-item"><span class="legend-line" style="border-top:2px dashed #818cf8;background:none;"></span> ${esc(cfg.idealCurveLabel)}</span>
            <span class="legend-item"><span class="legend-dot" style="background:rgba(56,189,248,0.45);border:1px solid #38bdf8;"></span> ${esc(cfg.zoneLabel || 'Slow Zone')}</span>
            <span class="legend-item"><span class="legend-dot" style="background:#10b981;"></span> Peak Moment</span>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title-group">
              <span class="icon-badge lags">${icon('lags', '', 18)}</span>
              <div>
                <h3>Slow Scenes (Lag Risk)</h3>
                <div class="card-sub">Lower percentage means faster pacing</div>
              </div>
            </div>
          </div>
          <div class="chart-container" id="chart-lag-bars"></div>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-dot" style="background:#10b981"></span> Fast</span>
            <span class="legend-item"><span class="legend-dot" style="background:#f59e0b"></span> Medium</span>
            <span class="legend-item"><span class="legend-dot" style="background:#38bdf8"></span> Slow</span>
            <span class="legend-item"><span class="legend-dot" style="background:#f43f5e"></span> Dragging</span>
          </div>
        </div>
      </div>

      <div class="selected-scene-strip">
        <div style="flex:1;min-width:260px;">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
            <span class="scene-num">Selected: Scene ${selMetric.index + 1}</span>
            <span class="scene-act-tag">${esc(selMetric.act)}</span>
            ${selMetric.isDeadZone ? `<span class="sev-pill suggestion">Slow Zone</span>` : ''}
          </div>
          <div style="font-family:var(--font-script);font-size:14.5px;font-weight:700;margin-bottom:3px;overflow-wrap:break-word;">${esc(selMetric.heading)}</div>
          <div style="font-size:12.5px;color:var(--text-secondary);">
            Conflict <strong style="color:#fb7185">${selMetric.conflictScore}/100</strong> ·
            Lag <strong style="color:#7dd3fc">${selMetric.lagScore}%</strong> ·
            ${selMetric.words} words (${selMetric.estMinutes} min) ·
            ${selMetric.issueCount} issue${selMetric.issueCount === 1 ? '' : 's'}
          </div>
          ${selMetric.imagination ? `
            <div class="imagination-box">
              <div class="imagination-meta-row">
                <span class="imagine-pill">Mood: ${esc(selMetric.imagination.mood)}</span>
                <span class="imagine-pill">Framing: ${esc(selMetric.imagination.staging)}</span>
                <span class="imagine-pill">Visual Feel: ${selMetric.imagination.sensoryScore}/100</span>
                ${selMetric.imagination.hasIronicContrast ? `<span class="imagine-pill contrast">Ironic Contrast</span>` : ''}
              </div>
              <div><strong>Imagined Scene:</strong> ${esc(selMetric.imagination.visualNote)}</div>
            </div>
          ` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" id="btn-strip-issues">See Issues</button>
          <button class="btn-analyze" style="padding:8px 14px;font-size:12.5px;" id="btn-strip-edit">${icon('editor', '', 14)} Edit This Scene</button>
        </div>
      </div>

      <div class="charts-row-equal">
        <div class="card">
          <div class="card-header">
            <div class="card-title-group">
              <span class="icon-badge agent">${icon('target', '', 18)}</span>
              <div>
                <h3>${esc(repCat.shortName)} Strength Radar</h3>
                <div class="card-sub">Gold = your script · Dashed = target</div>
              </div>
            </div>
          </div>
          <div class="chart-container" id="chart-radar"></div>
        </div>
        <div class="card">
          <div class="card-header">
            <div class="card-title-group">
              <span class="icon-badge agent">${icon('sparkles', '', 18)}</span>
              <div>
                <h3>Tone Signals Found</h3>
                <div class="card-sub">Supporting cues alongside your selected genre</div>
              </div>
            </div>
          </div>
          <div id="chart-genre-dna"></div>
        </div>
        <div class="card">
          <div class="card-header">
            <div class="card-title-group">
              <span class="icon-badge flaws">${icon('flaws', '', 18)}</span>
              <div>
                <h3>Issue Breakdown</h3>
                <div class="card-sub">Types of problems found</div>
              </div>
            </div>
          </div>
          <div id="chart-flaws-donut"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title-group">
            <span class="icon-badge indigo">${icon('character', '', 18)}</span>
            <div>
              <h3>Character Balance &amp; Tension</h3>
              <div class="card-sub">Speaking share and conflict involvement per character</div>
            </div>
          </div>
        </div>
        <div id="chart-characters"></div>
      </div>
    `;

    const onSelectScene = (idx) => {
      activeSceneIdx = idx;
      renderDashboard();
    };
    Charts.renderScoreGauge($('#chart-gauge'), report.overallScore, report.grade, scoreDelta);
    Charts.renderTensionArc($('#chart-tension-arc'), report, { selectedSceneIndex: selMetric.index, onSelectScene });
    Charts.renderPacingLagChart($('#chart-lag-bars'), report, { selectedSceneIndex: selMetric.index, onSelectScene });
    Charts.renderRadarChart($('#chart-radar'), report);
    Charts.renderGenreDNAChart($('#chart-genre-dna'), report);
    Charts.renderFlawsDonut($('#chart-flaws-donut'), report);
    Charts.renderCharacterChart($('#chart-characters'), report);

    $('#dash-view-issues')?.addEventListener('click', () => switchView('issues'));
    $('#dash-rerun')?.addEventListener('click', runEvaluationPipeline);
    $('#dash-cat-switch')?.addEventListener('change', (e) => {
      script.category = e.target.value;
      selectedCategoryId = e.target.value;
      Store.saveState(state);
      runEvaluationPipeline();
    });
    $('#dash-genre-input')?.addEventListener('change', (e) => {
      script.genres = normalizeGenres(e.target.value);
      script.genre = formatGenres(script.genres);
      selectedGenres = [...script.genres];
      Store.saveState(state);
      runEvaluationPipeline();
    });
    $('#btn-strip-edit')?.addEventListener('click', () => jumpToScene(selMetric.index));
    $('#btn-strip-issues')?.addEventListener('click', () => { issueFilter = 'all'; switchView('issues'); });
  }

  // ===== VIEW 4: ISSUES & FIX SUGGESTIONS =====
  function renderIssuesLab() {
    const script = getScript();
    const root = $('#issues-content');
    if (!script) {
      renderEmptyPrompt(root, 'No Script to Check Yet', 'Upload your script on Home to see conflict gaps, flaws, slow parts, and rewrite suggestions.');
      return;
    }

    const report = getReport(script.id);
    if (!report) {
      root.innerHTML = `<div class="empty-hero"><h2>Not Analyzed Yet</h2><p>Click Analyze Script to find conflict issues, flaws, and slow scenes.</p><button class="btn-analyze" id="iss-run-btn">${icon('agent', '', 16)} Analyze Script</button></div>`;
      $('#iss-run-btn')?.addEventListener('click', runEvaluationPipeline);
      return;
    }

    const decMap = getDecisionMap(script.id);
    const filtered = report.issues.filter((i) => {
      if (issueFilter === 'all') return true;
      if (issueFilter === 'critical') return i.severity === 'critical';
      return i.dimension === issueFilter;
    });

    let simLift = 0;
    report.issues.forEach((i) => { if (simChecked.has(i.id)) simLift += i.scoreLift; });
    const projectedScore = Math.min(98, report.overallScore + Math.min(35, simLift));
    const projectedGrade = scoreToGrade(projectedScore);
    const dimMeta = {
      conflict: { icon: 'conflict', cls: 'conflict' },
      flaw: { icon: 'flaws', cls: 'flaws' },
      lag: { icon: 'lags', cls: 'lags' }
    };
    const sevLabel = { critical: 'High', warning: 'Medium', suggestion: 'Tip' };

    root.innerHTML = `
      <div class="simulator-banner">
        <div>
          <h2 style="font-family:var(--font-display);font-size:19px;margin:0 0 4px;">Issues &amp; Score Preview</h2>
          <div style="font-size:13px;color:var(--text-secondary);">Check items below to preview how your score could improve when you fix them.</div>
        </div>
        <div class="sim-score-compare tabular">
          <div class="sim-num-box">
            <div class="label">Now</div>
            <div class="val">${report.overallScore} <span style="font-size:14px;color:var(--text-muted)">${esc(report.grade)}</span></div>
          </div>
          <span style="color:var(--score)">${icon('arrowRight', '', 20)}</span>
          <div class="sim-num-box">
            <div class="label">After Fixes</div>
            <div class="val" style="color:#34d399">${projectedScore} <span style="font-size:14px;color:#6ee7b7">${esc(projectedGrade)}</span></div>
          </div>
          ${simLift > 0 ? `<button class="btn btn-ghost btn-sm" id="btn-clear-sim">Clear</button>` : ''}
        </div>
      </div>

      <div class="filter-toolbar">
        <div class="filter-chips">
          ${[
            ['all', `All (${report.issues.length})`, 'issues'],
            ['critical', `High Priority (${report.totals.criticalCount})`, 'flag'],
            ['conflict', `Conflict (${report.totals.conflictIssueCount})`, 'conflict'],
            ['flaw', `Flaws (${report.totals.flawCount})`, 'flaws'],
            ['lag', `Slow Parts (${report.totals.lagIssueCount})`, 'lags']
          ].map(([k, lbl, ic]) => `<button class="filter-chip ${issueFilter === k ? 'active' : ''}" data-filter="${k}">${icon(ic, '', 13)} ${lbl}</button>`).join('')}
        </div>
        <button class="btn btn-secondary btn-sm" id="btn-sim-all">Preview High Priority</button>
      </div>

      <div class="issue-cards-list">
        ${filtered.length ? filtered.map((iss) => {
          const dm = dimMeta[iss.dimension] || dimMeta.flaw;
          const status = decMap[issueKey(iss)] || '';
          const isSim = simChecked.has(iss.id);
          return `
            <div class="issue-card ${status ? `status-${status}` : ''}">
              <div class="icon-badge ${dm.cls}">${icon(dm.icon, '', 18)}</div>
              <div>
                <div class="issue-meta-row">
                  <span class="sev-pill ${iss.severity}">${sevLabel[iss.severity] || iss.severity}</span>
                  <span class="scene-act-tag">${esc(iss.category)}</span>
                  <span style="font-size:12px;color:var(--text-muted);font-weight:600;">Scene ${iss.sceneIndex + 1}</span>
                  <span class="lift-pill">+${iss.scoreLift} pts</span>
                  ${status === 'fixed' ? `<span class="sev-pill" style="background:var(--score-soft);color:#34d399;">Done</span>` : ''}
                  ${status === 'dismissed' ? `<span class="sev-pill" style="background:rgba(148,163,184,0.14);color:var(--text-secondary);">Skipped</span>` : ''}
                </div>
                <h4 class="issue-title">${esc(iss.title)}</h4>
                <p class="issue-desc">${esc(iss.description)}</p>
                ${iss.excerpt ? `<div class="issue-excerpt">${esc(iss.excerpt)}</div>` : ''}
                <div class="issue-fix"><strong>Suggested Fix:</strong> ${esc(iss.fix)}</div>
              </div>
              <div class="issue-actions">
                <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);cursor:pointer;padding:4px 6px;border-radius:6px;background:rgba(255,255,255,0.03);">
                  <input type="checkbox" class="sim-chk" data-iss-id="${esc(iss.id)}" ${isSim ? 'checked' : ''} />
                  <span>Preview (+${iss.scoreLift})</span>
                </label>
                <button class="btn btn-secondary btn-sm" data-jump-s="${iss.sceneIndex}">${icon('editor', '', 13)} Open Scene</button>
                <button class="btn btn-ghost btn-sm" data-dec-key="${esc(issueKey(iss))}" data-dec-val="fixed" style="color:#34d399;">${icon('check', '', 13)} Mark Done</button>
                <button class="btn btn-ghost btn-sm" data-dec-key="${esc(issueKey(iss))}" data-dec-val="dismissed">Skip</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="card" style="text-align:center;padding:34px;color:var(--text-secondary);">No issues found in this category.</div>`}
      </div>
    `;

    root.querySelectorAll('[data-filter]').forEach((b) => {
      b.addEventListener('click', () => { issueFilter = b.dataset.filter; renderIssuesLab(); });
    });
    root.querySelectorAll('.sim-chk').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (chk.checked) simChecked.add(chk.dataset.issId);
        else simChecked.delete(chk.dataset.issId);
        renderIssuesLab();
      });
    });
    $('#btn-clear-sim')?.addEventListener('click', () => { simChecked.clear(); renderIssuesLab(); });
    $('#btn-sim-all')?.addEventListener('click', () => {
      report.issues.filter((i) => i.severity === 'critical').forEach((i) => simChecked.add(i.id));
      renderIssuesLab();
    });
    root.querySelectorAll('[data-jump-s]').forEach((b) => {
      b.addEventListener('click', () => jumpToScene(Number(b.dataset.jumpS)));
    });
    root.querySelectorAll('[data-dec-key]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.decKey;
        const v = b.dataset.decVal;
        if (decMap[k] === v) delete decMap[k];
        else decMap[k] = v;
        Store.saveState(state);
        updateTopbarState();
        renderIssuesLab();
      });
    });
  }

  // ===== ANALYSIS PIPELINE =====
  const PIPELINE_STEPS = [
    'Reading scenes and story flow',
    'Imagining lighting, staging & sensory mood',
    'Checking conflict & multi-genre contrast',
    'Finding flaws and slow parts',
    'Calculating score and visual graphs'
  ];

  async function runEvaluationPipeline() {
    const script = getScript();
    if (!script) {
      toast('Upload or create a script first.', 'warn');
      switchView('home');
      return;
    }

    const overlay = $('#agent-run-overlay');
    $('#progress-title').textContent = 'Analyzing Your Script…';
    $('#progress-sub').textContent = `Evaluating "${script.title}"`;
    const stepsEl = $('#agent-steps');
    stepsEl.innerHTML = PIPELINE_STEPS.map((txt, i) => `
      <div class="agent-step-row" id="pipe-step-${i}"><span class="step-dot"></span><span>${esc(txt)}</span></div>
    `).join('');
    overlay.classList.add('open');

    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < PIPELINE_STEPS.length; i++) {
      const row = $(`#pipe-step-${i}`);
      row.classList.add('running');
      await delay(140);
      row.classList.remove('running');
      row.classList.add('done');
    }

    const report = analyzeScreenplay(script);
    state.reports[script.id] = report;
    if (!state.snapshots[script.id]) state.snapshots[script.id] = [];
    state.snapshots[script.id].unshift({
      analyzedAt: report.analyzedAt,
      overallScore: report.overallScore,
      grade: report.grade,
      conflictScore: report.totals.conflictScore,
      flawCount: report.totals.flawCount,
      lagScore: report.totals.lagScore,
      deadZoneCount: report.totals.deadZoneCount,
      scenes: report.totals.scenes,
      words: report.totals.words
    });
    if (state.snapshots[script.id].length > 15) state.snapshots[script.id].pop();

    dirtySinceAnalysis = false;
    simChecked.clear();
    $('#btn-analyze').classList.remove('needs-run');
    Store.saveState(state);

    await delay(140);
    overlay.classList.remove('open');
    updateTopbarState();
    switchView('dashboard');
    toast(`Analysis complete — ${report.overallScore}/100 (${report.grade})`, 'success');
  }

  // ===== CHAT DRAWER =====
  function openChatDrawer() {
    $('#agent-drawer').classList.add('open');
    $('#drawer-backdrop').classList.add('open');
    $('#drawer-agent-mode').textContent = state.settings.geminiApiKey ? `Live Gemini (${state.settings.geminiModel})` : 'Built-in Story Analyzer';
    if (!chatHistory.length) {
      const script = getScript();
      const report = getReport(script?.id);
      chatHistory.push({
        role: 'agent',
        html: report
          ? `<p>I analyzed <strong>${esc(script.title)}</strong> (<strong>${report.overallScore}/100 · ${report.grade}</strong>).</p><p>Ask me about slow parts, conflict, flaws, or pick a quick question below.</p>`
          : `<p>Upload a script and click <strong>Analyze Script</strong>, then ask me anything about its conflict, flaws, pacing, or fixes.</p>`
      });
    }
    renderChat();
    setTimeout(() => $('#chat-input').focus(), 180);
  }

  function closeChatDrawer() {
    $('#agent-drawer').classList.remove('open');
    $('#drawer-backdrop').classList.remove('open');
  }

  function renderChat() {
    const el = $('#chat-messages');
    el.innerHTML = chatHistory.map((m) => `<div class="chat-msg ${m.role}">${m.html}</div>`).join('');
    el.scrollTop = el.scrollHeight;
  }

  async function sendChatQuestion(q) {
    const text = (q || '').trim();
    if (!text || isChatBusy) return;
    isChatBusy = true;
    chatHistory.push({ role: 'user', html: esc(text) });
    chatHistory.push({ role: 'agent', html: `<em style="color:var(--text-muted)">Thinking…</em>` });
    renderChat();
    $('#chat-input').value = '';

    const script = getScript();
    const report = getReport(script?.id);
    let replyHtml = '';
    if (state.settings.geminiApiKey && script) {
      try {
        const md = await askGeminiCritique({ apiKey: state.settings.geminiApiKey, model: state.settings.geminiModel, script, report, userQuestion: text });
        replyHtml = md.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `<p>${esc(l).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`).join('');
      } catch (err) {
        replyHtml = `<p style="color:#fbbf24"><em>Live API unavailable (${esc(err.message)}). Using built-in analyzer:</em></p>` + generateLocalAgentReply(text, script, report);
      }
    } else {
      await new Promise((r) => setTimeout(r, 200));
      replyHtml = generateLocalAgentReply(text, script, report);
    }
    chatHistory[chatHistory.length - 1] = { role: 'agent', html: replyHtml };
    isChatBusy = false;
    renderChat();
  }

  // ===== MODALS =====
  function openModal(id) { $(`#${id}`).classList.add('open'); }
  function closeModal(id) { $(`#${id}`).classList.remove('open'); }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function openExportModal() {
    const script = getScript();
    if (!script) {
      toast('Upload or create a script before exporting.', 'warn');
      return;
    }
    const report = getReport(script.id);
    const safeName = (script.title || 'script').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'script';
    $('#export-modal-body').innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button class="btn btn-secondary" id="exp-txt" style="justify-content:flex-start;padding:12px 14px;">${icon('editor', '', 17)}<span>Export Formatted Text (.txt)</span></button>
        <button class="btn btn-secondary" id="exp-fountain" style="justify-content:flex-start;padding:12px 14px;">${icon('editor', '', 17)}<span>Export Fountain Script (.fountain)</span></button>
        <button class="btn btn-secondary" id="exp-print" style="justify-content:flex-start;padding:12px 14px;">${icon('print', '', 17)}<span>Print / Save as PDF</span></button>
        <button class="btn btn-secondary" id="exp-md" style="justify-content:flex-start;padding:12px 14px;" ${!report ? 'disabled' : ''}>${icon('score', '', 17)}<span>Export Analysis Report (.md)</span></button>
      </div>
    `;
    $('#exp-txt').addEventListener('click', () => { downloadFile(`${safeName}.txt`, toPlainScript(script), 'text/plain;charset=utf-8'); toast('Saved .txt file', 'success'); });
    $('#exp-fountain').addEventListener('click', () => { downloadFile(`${safeName}.fountain`, toFountain(script), 'text/plain;charset=utf-8'); toast('Saved .fountain file', 'success'); });
    $('#exp-print').addEventListener('click', () => { closeModal('export-modal'); switchView('editor'); setTimeout(() => window.print(), 220); });
    $('#exp-md')?.addEventListener('click', () => {
      if (!report) return;
      const md = [
        `# WRITER AI Report — ${script.title}`,
        `Score: ${report.overallScore}/100 (${report.grade}) — ${report.verdict.label}`,
        '',
        report.summary,
        '',
        `## Issues & Suggested Fixes`,
        ...report.issues.map((i) => `- **Scene ${i.sceneIndex + 1} · ${i.title}** (+${i.scoreLift} pts): ${i.fix}`)
      ].join('\n');
      downloadFile(`${safeName}-report.md`, md, 'text/markdown;charset=utf-8');
      toast('Saved analysis report (.md)', 'success');
    });
    openModal('export-modal');
  }

  function openSettingsModal() {
    const iconCards = [
      ['brand', 'WRITER AI', ''],
      ['catShort', 'Short Film', 'agent'],
      ['catFeature', 'Feature Film', 'conflict'],
      ['catAd', 'Ad Film', 'lags'],
      ['catPilot', 'Pilot Film', 'flaws'],
      ['catDoc', 'Documentary', 'score'],
      ['conflict', 'Conflict', 'conflict'],
      ['flaws', 'Flaws', 'flaws'],
      ['lags', 'Slow Parts', 'lags'],
      ['score', 'Score', 'score'],
      ['agent', 'AI Agent', 'agent'],
      ['pacing', 'Pacing', 'indigo']
    ];
    $('#settings-modal-body').innerHTML = `
      <div class="card" style="padding:14px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
          ${icon('key', '', 16)}
          <strong style="font-family:var(--font-display);">Optional Gemini API Key</strong>
        </div>
        <p style="margin:0 0 10px;font-size:12.5px;color:var(--text-secondary);">Works offline without an API key. Add your own Gemini key below if you want live AI answers inside Ask AI.</p>
        <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:10px;">
          <div class="form-field">
            <label for="set-api-key">API Key (optional)</label>
            <input id="set-api-key" type="password" class="form-input" value="${esc(state.settings.geminiApiKey || '')}" placeholder="AIza..." />
          </div>
          <div class="form-field">
            <label for="set-model">Model</label>
            <input id="set-model" class="form-input" value="${esc(state.settings.geminiModel || 'gemini-2.5-flash')}" />
          </div>
        </div>
      </div>
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:10px;">WRITER AI Icons (saved in assets/icons/)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px;">
          ${iconCards.map(([k, lbl, cls]) => `
            <div style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 6px;border-radius:10px;background:var(--bg-panel);border:1px solid var(--border-subtle);">
              ${cls ? `<span class="icon-badge ${cls}">${icon(k, '', 20)}</span>` : icon(k, '', 32)}
              <span style="font-size:11px;font-weight:600;color:var(--text-secondary);">${esc(lbl)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    openModal('settings-modal');
  }

  // ===== BOOTSTRAP =====
  function bootstrap() {
    mountStaticIcons();
    updateTopbarState();
    switchView(activeView);

    $('#brand-home-link').addEventListener('click', () => switchView('home'));
    $$('.nav-tab[data-view]').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));
    $('#btn-analyze').addEventListener('click', runEvaluationPipeline);
    $('#btn-open-chat').addEventListener('click', openChatDrawer);
    $('#btn-close-chat').addEventListener('click', closeChatDrawer);
    $('#drawer-backdrop').addEventListener('click', closeChatDrawer);
    $('#btn-export-modal').addEventListener('click', openExportModal);
    $('#btn-settings-modal').addEventListener('click', openSettingsModal);

    // Editor toolbar actions
    const addSceneHandler = () => {
      const script = getScript();
      if (!script) return;
      pushUndo();
      script.scenes.push({
        id: uid('sc'),
        blocks: [
          { id: uid('bl'), type: 'heading', text: `INT. SCENE ${script.scenes.length + 1} - DAY` },
          { id: uid('bl'), type: 'action', text: '' }
        ]
      });
      activeSceneIdx = script.scenes.length - 1;
      markDirty();
      renderEditorAll();
      focusBlock(activeSceneIdx, 0);
    };
    $('#btn-add-scene').addEventListener('click', addSceneHandler);
    $('#btn-add-scene-footer').addEventListener('click', addSceneHandler);

    $('#btn-upload-another').addEventListener('click', () => $('#global-file-input').click());
    $('#global-file-input').addEventListener('change', (e) => {
      if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
      e.target.value = '';
    });

    $$('#format-pills .fmt-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const script = getScript();
        const bl = script?.scenes[selectedBlock.sceneIdx]?.blocks?.[selectedBlock.blockIdx];
        if (!bl) return;
        pushUndo();
        bl.type = pill.dataset.type;
        markDirty();
        renderScriptPaper();
        focusBlock(selectedBlock.sceneIdx, selectedBlock.blockIdx);
      });
    });

    $('#btn-undo').addEventListener('click', () => {
      const script = getScript();
      if (!script || !undoStack.length) return;
      redoStack.push(JSON.stringify(script.scenes));
      script.scenes = JSON.parse(undoStack.pop());
      markDirty();
      renderEditorAll();
    });
    $('#btn-redo').addEventListener('click', () => {
      const script = getScript();
      if (!script || !redoStack.length) return;
      undoStack.push(JSON.stringify(script.scenes));
      script.scenes = JSON.parse(redoStack.pop());
      markDirty();
      renderEditorAll();
    });
    $('#btn-toggle-paper').addEventListener('click', () => {
      state.settings.paperDark = !state.settings.paperDark;
      syncPaperThemeIcon();
      Store.saveState(state);
    });
    $('#btn-toggle-raw').addEventListener('click', () => setRawMode(!rawMode));
    $('#btn-raw-cancel').addEventListener('click', () => setRawMode(false));
    $('#btn-raw-apply').addEventListener('click', () => {
      const script = getScript();
      if (!script) return;
      const raw = $('#raw-textarea').value;
      if (looksLikeBinaryOrPdf(raw)) {
        toast('That looks like unreadable binary data, not script text.', 'error');
        return;
      }
      pushUndo();
      script.scenes = parseScreenplay(raw);
      activeSceneIdx = 0;
      setRawMode(false);
      markDirty();
      renderEditorAll();
      toast(`Updated ${script.scenes.length} scene${script.scenes.length === 1 ? '' : 's'}`, 'success');
    });

    // Populate Paste Modal Category dropdown & Genres input
    const impCat = $('#imp-category');
    const impGenre = $('#imp-genre');
    impCat.innerHTML = CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === selectedCategoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    impGenre.value = formatGenres(selectedGenres);

    // Paste modal
    const handlePasteCreate = (autoAnalyze) => {
      const raw = $('#imp-text').value.trim();
      if (!raw) { toast('Paste your script text first.', 'warn'); return; }
      if (looksLikeBinaryOrPdf(raw)) { toast('That looks like raw PDF binary data. Please upload the .pdf file from Home instead.', 'error'); return; }
      const id = uid('script');
      const parsedGenres = normalizeGenres(impGenre.value || selectedGenres);
      const s = {
        id,
        title: $('#imp-title').value.trim() || 'MY SCRIPT',
        category: impCat.value || selectedCategoryId,
        genres: parsedGenres,
        genre: formatGenres(parsedGenres),
        logline: '',
        uploadedAt: new Date().toISOString(),
        scenes: parseScreenplay(raw)
      };
      selectedCategoryId = s.category;
      selectedGenres = [...s.genres];
      state.scripts.unshift(s);
      state.activeScriptId = id;
      activeSceneIdx = 0;
      chatHistory = [];
      Store.saveState(state);
      $('#imp-title').value = '';
      $('#imp-text').value = '';
      closeModal('paste-modal');
      if (autoAnalyze) runEvaluationPipeline();
      else {
        dirtySinceAnalysis = true;
        switchView('editor');
        toast(`Opened "${s.title}"`, 'success');
      }
    };
    $('#btn-imp-load').addEventListener('click', () => handlePasteCreate(false));
    $('#btn-imp-analyze').addEventListener('click', () => handlePasteCreate(true));
    $('#btn-imp-suggest')?.addEventListener('click', () => {
      const raw = $('#imp-text').value.trim();
      if (!raw || raw.length < 15) {
        toast('Paste a bit more text first so I can detect the genre.', 'warn');
        return;
      }
      if (looksLikeBinaryOrPdf(raw)) {
        toast('Please upload the PDF file from Home instead of pasting binary data.', 'error');
        return;
      }
      const d = detectFromRawText(raw);
      impCat.value = d.suggestedCategory.id;
      impGenre.value = d.suggestedGenres.join(' / ');
      toast(`Suggested: ${d.suggestedCategory.name} · ${d.suggestedGenres.join(' / ')}`, 'success');
    });

    // Upload auto-suggest modal buttons
    $('#btn-suggest-apply').addEventListener('click', () => {
      if (!pendingUpload) return;
      finalizeUploadedScript(pendingUpload.chosenCatId, pendingUpload.chosenGenres);
    });
    $('#btn-suggest-keep-mine').addEventListener('click', () => {
      if (!pendingUpload) return;
      finalizeUploadedScript(selectedCategoryId, selectedGenres);
    });

    // Settings
    $('#btn-save-settings').addEventListener('click', () => {
      state.settings.geminiApiKey = $('#set-api-key').value.trim();
      state.settings.geminiModel = $('#set-model').value.trim() || 'gemini-2.5-flash';
      Store.saveState(state);
      closeModal('settings-modal');
      toast('Settings saved', 'success');
    });
    $('#btn-clear-data').addEventListener('click', () => {
      state = Store.resetState();
      activeSceneIdx = 0;
      chatHistory = [];
      simChecked.clear();
      dirtySinceAnalysis = false;
      syncPaperThemeIcon();
      closeModal('settings-modal');
      switchView('home');
      toast('All saved scripts cleared', 'info');
    });

    // Modals close
    $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
    $$('.overlay-backdrop').forEach((bg) => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg && bg.id !== 'agent-run-overlay') bg.classList.remove('open');
      });
    });

    // Chat
    $('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); sendChatQuestion($('#chat-input').value); });
    $$('#quick-prompts .prompt-pill').forEach((p) => p.addEventListener('click', () => sendChatQuestion(p.dataset.q)));

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && getScript()) {
        e.preventDefault();
        runEvaluationPipeline();
      } else if (e.key === 'Escape') {
        closeChatDrawer();
        ['paste-modal', 'suggest-modal', 'export-modal', 'settings-modal'].forEach(closeModal);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
})();
