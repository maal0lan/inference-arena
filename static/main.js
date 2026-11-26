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
  messagesContainer.innerHTML = `<div class="welcome-card"><div class="welcome-icon">🚀<</div><h3>KEA Cyberbully Testing Lab</h3><p>Type any comment or message below to inspect its cyberbullying probability, decision threshold, and intent diagnostics.</p></div>`;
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
  placeholder.innerHTML = `<!-- bubble --><div class="bubble">${escapeHtml(text)}</div><div class="msg-footer"><span class="score-tag">Classifying with transformer...</span></div>`;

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
    placeholder.className = `chat-msg user ${isBully ? 'cyberbullying' : 'safe'}`;
    placeholder.innerHTML = `<div class="bubble">${escapeHtml(data.text)}</div><div class="msg-footer"><span class="tag-badge ${isBully ? 'tag-bullying' : 'tag-safe'}">${isBully ? 'Cyberbullying' : 'Safe'}</span><span class="score-tag">${(data.score * 100).toFixed(1)}%</span><span class="intent-tag">[${data.category}]</span><span class="latency-tag">${data.latency_ms} ms</span></div>`;
    placeholder.classList.remove('cyberbullying', 'safe');
    placeholder.classList.add(isBully ? 'cyberbullying' : 'safe');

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
    catBars += `<!-- bar --><div class="bar-row"><div class="bar-labels"><span style="${isPrimary ? 'color:#38bdf8; font-weight:600;' : ''}">${cat.category}</span><span>${pct}%</span></div><div class="bar-track"><div class="bar-fill ${cat.score > 0.4 ? 'high' : ''}" style="width: ${Math.min(100, Math.max(2, cat.score * 100))}%"></div></div></div>`;
  });

  inspectorBody.innerHTML = `
    <div class="verdict-banner ${isBully ? 'flagged' : 'safe'}">
      <div class="verdict-top">
        <span class="verdict-label">${isBully ? '🚀 Cyberbullying Detected' : '᝕ Non-Bullying / Safe'}</span>
        <span class="verdict-score">${(data.score * 100).toFixed(1)}%</span>
      </div>
      <div class="verdict-desc">
        ${data.explanation ? data.explanation.assessment : ''}
      </div>
    </div>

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
          <div class="metric-lbl">Inference Latency</div>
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
      <div class="insp-title">Auxiliary Intent Head (Top Probabilities)</div>
      ${catBars}
    </div>
  `;
}

runCleanBtn.addEventListener('click', async () => {
  const text = cleanInput.value;
  if (!text) return;
  runCleanBtn.disabled = true;
  try {
    const res = await fetch('/api/clean', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    const data = await res.json();
    cleanOutputText.textContent = data.cleaned;
    cleanResultBox.style.display = 'block';
  } finally {
    runCleanBtn.disabled = false;
  }
});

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
      batchSummary.textContent = `Finished ${data.total} texts in ${data.latency_ms} ms (${(data.latency_ms / data.total).toFixed(1)} ms/item)`;
      batchTableBody.innerHTML = '';
      data.results.forEach(r => {
        const row = document.createElement('tr');
        row.innerHTML = `<td><span class="tag-badge ${r.is_cyberbullying ? 'tag-bullying' : 'tag-safe'}">${r.is_cyberbullying ? 'Bullying' : 'Safe'}</span></td><td style="max-width:320px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(r.text)}</td><td style="font-family:monospace; color:#38bdf8;">${(r.score * 100).toFixed(1)}%</td><td style="font-family:monospace; font-size:0.75rem; color:#94a3b8;">${r.category}</td>`;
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
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;');
}
