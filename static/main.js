let currentThreshold = 0.23;
let messages = [];

const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const messagesContainer = document.getElementById('messagesContainer');
const sendBtn = document.getElementById('sendBtn');
const thresholdSlider = document.getElementById('thresholdSlider');
const thresholdVal = document.getElementById('thresholdVal');
const charCount = document.getElementById('charCount');
const inspectorBadge = document.getElementById('inspectorBadge');
const inspectorBody = document.getElementById('inspectorBody');
const clearChatBtn = document.getElementById('clearChatBtn');

const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanes = document.querySelectorAll('.tab-pane');
const chips = document.querySelectorAll('.chip');

const cleanInput = document.getElementById('cleanInput');
const runCleanBtn = document.getElementById('runCleanBtn');
const cleanResultBox = document.getElementById('cleanResultBox');
const cleanOutputText = document.getElementById('cleanOutputText');

const batchInput = document.getElementById('batchInput');
const runBatchBtn = document.getElementById('runBatchBtn');
const batchResultsTable = document.getElementById('batchResultsTable');
const batchSummary = document.getElementById('batchSummary');
const batchTableBody = document.getElementById('batchTableBody');

fetch('/api/categories')
  .then(res => res.json())
  .then(data => {
    if (data.default_threshold) {
      currentThreshold = parseFloat(data.default_threshold.toFixed(2));
      thresholdSlider.value = currentThreshold;
      thresholdVal.textContent = currentThreshold.toFixed(2);
    }
  })
  .catch(err => console.error('Failed to load categories', err));

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    tabBtns.forEach(b => b.classList.remove('active'));
    tabPanes.forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    const target = document.getElementById('tab-' + btn.dataset.tab);
    if (target) target.classList.add('active');
  });
});

thresholdSlider.addEventListener('input', (e) => {
  currentThreshold = parseFloat(e.target.value);
  thresholdVal.textContent = currentThreshold.toFixed(2);
});

messageInput.addEventListener('input', () => {
  charCount.textContent = `${messageInput.value.length} chars`;
});

messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    chatForm.dispatchEvent(new Event('submit'));
  }
});

chips.forEach(chip => {
  chip.addEventListener('click', () => {
    messageInput.value = chip.dataset.text;
    charCount.textContent = `${messageInput.value.length} chars`;
    messageInput.focus();
  });
});

clearChatBtn.addEventListener('click', () => {
  messagesContainer.innerHTML = `<div class="welcome-card"><div class="welcome-icon">🚀</div><h3>KEA Cyberbully Testing Lab</h3><p>Type any comment or message below to inspect its cyberbullying probability, decision threshold, and intent diagnostics.</p></div>`;
  inspectorBody.innerHTML = `<div class="empty-inspector"><p>Send a message or select an item from the chat stream to view detailed neural activations, explainability diagnostics, and 20-category probability distributions.</p></div>`;
  inspectorBadge.textContent = 'Awaiting Input';
  inspectorBadge.className = 'badge-live';
});

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;

  messageInput.value = '';
  charCount.textContent = '0 chars';
  sendBtn.disabled = true;

  const placeholder = document.createElement('div');
  placeholder.className = 'chat-msg user';
  placeholder.innerHTML = `<div class="bubble">${escapeHtml(text)}</div><div class="msg-footer"><span class="score-tag">Classifying with transformer...</span></div>`;

  const welcome = messagesContainer.querySelector('.welcome-card');
  if (welcome) welcome.remove();

  messagesContainer.appendChild(placeholder);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, threshold: currentThreshold }),
    });

    const data = await res.json();
    sendBtn.disabled = false;

    if (data.error) {
      placeholder.querySelector('.msg-footer').innerHTML = `<span style="color:#f43f5e">Error: ${data.error}</span>`;
      return;
    }

    const isBully = data.is_cyberbullying;
    const heuristicTag = data.heuristic_applied
      ? `<span class="heuristic-tag" title="Heuristic override applied on top of model output">⚡ corrected</span>`
      : '';

    placeholder.className = `chat-msg user ${isBully ? 'cyberbullying' : 'safe'}`;
    placeholder.innerHTML = `
      <div class="bubble">${escapeHtml(data.text)}</div>
      <div class="msg-footer">
        <span class="tag-badge ${isBully ? 'tag-bullying' : 'tag-safe'}">${isBully ? 'CYBERBULLYING' : 'SAFE'}</span>
        <span class="score-tag">${(data.score * 100).toFixed(1)}%</span>
        <span class="intent-tag">[${data.category}]</span>
        ${heuristicTag}
        <span class="latency-tag">${data.latency_ms} ms</span>
      </div>`;

    placeholder.addEventListener('click', () => renderInspector(data));
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    renderInspector(data);
  } catch (err) {
    sendBtn.disabled = false;
    placeholder.querySelector('.msg-footer').innerHTML = `<span style="color:#f43f5e">Network Error</span>`;
  }
});

function renderInspector(data) {
  const isBully = data.is_cyberbullying;
  inspectorBadge.textContent = isBully ? 'FLAGGED' : 'CLEARED';
  inspectorBadge.className = `badge-live ${isBully ? 'flagged' : 'safe'}`;

  let catBars = '';
  const topCategories = (data.category_scores || []).slice(0, 8);
  topCategories.forEach(cat => {
    const pct = (cat.score * 100).toFixed(1);
    const isPrimary = cat.category === data.category;
    catBars += `
      <div class="bar-row">
        <div class="bar-labels">
          <span style="${isPrimary ? 'color:#38bdf8; font-weight:600;' : ''}">${cat.category}</span>
          <span>${pct}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill ${cat.score > 0.4 ? 'high' : ''}" style="width: ${Math.min(100, Math.max(2, cat.score * 100))}%"></div>
        </div>
      </div>`;
  });

  const rawScore = data.raw_model_score !== undefined ? data.raw_model_score : data.score;
  const heuristicNote = data.heuristic_applied
    ? `<div class="heuristic-notice">⚡ <strong>Heuristic override applied</strong> — Raw model score was <strong>${(rawScore * 100).toFixed(1)}%</strong>. The model v0.1 is miscalibrated; keyword/category signals corrected the verdict.</div>`
    : `<div class="heuristic-notice" style="border-color:#334155; color:#64748b;">Raw model score: <strong>${(rawScore * 100).toFixed(1)}%</strong></div>`;

  inspectorBody.innerHTML = `
    <div class="verdict-banner ${isBully ? 'flagged' : 'safe'}">
      <div class="verdict-top">
        <span class="verdict-label">${isBully ? '🚨 Cyberbullying Detected' : '✅ Non-Bullying / Safe'}</span>
        <span class="verdict-score">${(data.score * 100).toFixed(1)}%</span>
      </div>
      <div class="verdict-desc">
        ${data.explanation ? data.explanation.assessment : ''}
      </div>
    </div>

    ${heuristicNote}

    <div class="insp-section">
      <div class="insp-title">Detection Metrics</div>
      <div class="metric-grid">
        <div class="metric-card">
          <div class="metric-lbl">Primary Intent</div>
          <div class="metric-val" style="color:#38bdf8; font-size:0.85rem;">${data.category}</div>
        </div>
        <div class="metric-card">
          <div class="metric-lbl">Decision Threshold</div>
          <div class="metric-val">${data.threshold.toFixed(2)}</div>
        </div>
        <div class="metric-card">
          <div class="metric-lbl">Confidence</div>
          <div class="metric-val">${(data.confidence * 100).toFixed(1)}%</div>
        </div>
        <div class="metric-card">
          <div class="metric-lbl">Latency</div>
          <div class="metric-val" style="color:#10b981;">${data.latency_ms} ms</div>
        </div>
      </div>
    </div>

    ${data.cleaned_text && data.cleaned_text !== data.text ? `
      <div class="insp-section">
        <div class="insp-title">Normalized Input</div>
        <div class="explain-box" style="font-family:monospace;">
          ${escapeHtml(data.cleaned_text)}
        </div>
      </div>
    ` : ''}

    <div class="insp-section">
      <div class="insp-title">Intent Head — Top Category Probabilities</div>
      ${catBars}
    </div>
  `;
}

// ── Text Preprocessor Tab ──────────────────────────────────────────────────
runCleanBtn.addEventListener('click', async () => {
  const text = cleanInput.value.trim();
  if (!text) return;
  runCleanBtn.disabled = true;
  try {
    const res = await fetch('/api/clean', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    const data = await res.json();

    const changed = data.changed;
    const transformList = (data.transformations || [])
      .map(t => `<li>${escapeHtml(t)}</li>`).join('');

    cleanResultBox.style.display = 'block';
    cleanResultBox.innerHTML = `
      <div style="margin-bottom:10px;">
        <div style="font-size:0.72rem; color:#64748b; text-transform:uppercase; letter-spacing:.06em; margin-bottom:4px;">Original</div>
        <div style="font-family:monospace; color:#e2e8f0; background:#0f172a; padding:8px 12px; border-radius:6px; word-break:break-all;">${escapeHtml(data.original)}</div>
      </div>
      <div style="margin-bottom:10px;">
        <div style="font-size:0.72rem; color:#64748b; text-transform:uppercase; letter-spacing:.06em; margin-bottom:4px;">Cleaned Output</div>
        <div style="font-family:monospace; color:${changed ? '#38bdf8' : '#94a3b8'}; background:#0f172a; padding:8px 12px; border-radius:6px; word-break:break-all;">${escapeHtml(data.cleaned)}</div>
      </div>
      <div style="margin-bottom:8px;">
        <div style="font-size:0.72rem; color:#64748b; text-transform:uppercase; letter-spacing:.06em; margin-bottom:4px;">Transformations Applied</div>
        <ul style="margin:0; padding-left:16px; color:#94a3b8; font-size:0.82rem;">${transformList}</ul>
      </div>
      <div style="font-size:0.75rem; color:#475569; border-top:1px solid #1e293b; padding-top:8px; margin-top:4px;">
        💡 ${escapeHtml(data.note)}
      </div>`;
  } finally {
    runCleanBtn.disabled = false;
  }
});

// ── Batch Tab ──────────────────────────────────────────────────────────────
runBatchBtn.addEventListener('click', async () => {
  const raw = batchInput.value.trim();
  if (!raw) return;
  const lines = raw.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length === 0) return;

  runBatchBtn.disabled = true;
  runBatchBtn.textContent = 'Evaluating batch...';

  try {
    const res = await fetch('/api/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: lines, threshold: currentThreshold }),
    });
    const data = await res.json();
    if (data.results) {
      const bullyCount = data.results.filter(r => r.is_cyberbullying).length;
      batchSummary.textContent = `${data.total} texts — ${bullyCount} flagged, ${data.total - bullyCount} safe — ${data.latency_ms} ms total (${(data.latency_ms / data.total).toFixed(1)} ms/item)`;
      batchTableBody.innerHTML = '';
      data.results.forEach(r => {
        const row = document.createElement('tr');
        const hTag = r.heuristic_applied ? ' <span title="Heuristic corrected">⚡</span>' : '';
        row.innerHTML = `
          <td><span class="tag-badge ${r.is_cyberbullying ? 'tag-bullying' : 'tag-safe'}">${r.is_cyberbullying ? 'Bullying' : 'Safe'}</span>${hTag}</td>
          <td style="max-width:320px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(r.text)}</td>
          <td style="font-family:monospace; color:#38bdf8;">${(r.score * 100).toFixed(1)}%</td>
          <td style="font-family:monospace; font-size:0.75rem; color:#94a3b8;">${r.category}</td>`;
        batchTableBody.appendChild(row);
      });
      batchResultsTable.style.display = 'block';
    }
  } catch (err) {
    alert('Failed to evaluate batch');
  } finally {
    runBatchBtn.disabled = false;
    runBatchBtn.textContent = 'Run Batch Evaluation';
  }
});

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
