/**
 * PeerScript — Collaborative Review Platform
 * FILE: script.js
 * PURPOSE: All application logic — data, rendering, user actions, AI calls
 *
 * TABLE OF CONTENTS:
 *  1.  Storage Helpers        — save/load documents from browser storage
 *  2.  Sample Data            — three pre-loaded demo documents
 *  3.  App State              — runtime variables tracking what is active
 *  4.  Toast Notifications    — small pop-up messages at bottom-right
 *  5.  Claude AI API          — shared helper to call the Claude API
 *  6.  AI Review              — generate 3 peer-review comments via AI
 *  7.  AI Suggest Revision    — let AI rewrite the document draft
 *  8.  Sidebar Rendering      — draw the document list on the left
 *  9.  Document Selection     — pick which document is being viewed
 * 10.  Main Area Rendering    — draw the doc viewer + comment panel
 * 11.  Comment Rendering      — comment cards and the add-comment form
 * 12.  User Actions           — tab switch, paragraph select, add comment, resolve
 * 13.  Revise Modal           — open/close/save a new version
 * 14.  Version History        — restore an older version
 * 15.  Upload Modal           — upload a new document (file or pasted text)
 * 16.  Drag & Drop            — attach drag events to the upload zone
 * 17.  Modal Backdrop Close   — click outside modal to dismiss
 * 18.  Initialisation         — load saved data and kick off the first render
 */


/* ═══════════════════════════════════════════════════════════════
   1. STORAGE HELPERS
   Uses window.storage (Claude artifact persistent storage API).
   Falls back silently if not available (e.g. during local dev).
═══════════════════════════════════════════════════════════════ */
const STORAGE_KEY = 'peerscript_docs_v2';

/**
 * Saves the current docs array to persistent storage and briefly
 * shows the green "Data saved" banner at the top of the page.
 */
function saveDocs() {
  try {
    window.storage.set(STORAGE_KEY, JSON.stringify(docs));
    document.getElementById('persistBanner').style.display = 'flex';
    setTimeout(() => {
      document.getElementById('persistBanner').style.display = 'none';
    }, 2500);
  } catch (e) {
    // storage not available in this environment — silently skip
  }
}

/**
 * Loads documents from persistent storage.
 * Returns the parsed array, or null if nothing was saved yet.
 */
async function loadDocs() {
  try {
    const result = await window.storage.get(STORAGE_KEY);
    if (result && result.value) {
      return JSON.parse(result.value);
    }
  } catch (e) { /* no saved data */ }
  return null;
}


/* ═══════════════════════════════════════════════════════════════
   2. SAMPLE DATA
   Three demo documents pre-loaded so the app looks useful
   immediately. Each document has:
     - id           : unique number
     - title/author : display info
     - status       : draft | review | revised | approved
     - currentVersion : which version number is shown by default
     - versions[]   : array of version objects, each with content[]
     - comments[]   : array of comment objects
═══════════════════════════════════════════════════════════════ */
let docs = [
  {
    id: 1,
    title: "Climate Change and Agricultural Systems",
    author: "Aria Singh",
    status: "review",
    currentVersion: 2,
    versions: [
      {
        v: 1,
        note: "Initial submission",
        date: "Apr 10, 2026",
        author: "Aria Singh",
        commentCount: 5,
        content: [
          { id: "p1", section: "Introduction", text: "Climate change poses one of the most significant threats to global agricultural systems. Rising temperatures, shifting precipitation patterns, and increasing frequency of extreme weather events are fundamentally altering the conditions under which food is produced worldwide." },
          { id: "p2", section: "Introduction", text: "This paper examines the multifaceted impact of climate variability on crop yields, livestock productivity, and food security across different geographic regions, with particular focus on vulnerable communities in the Global South." },
          { id: "p3", section: "Methodology", text: "Data was collected from 47 long-term agricultural monitoring stations across six continents, spanning observations from 1980 to 2024. Statistical analysis employed multivariate regression models to isolate climate variables from other confounding agricultural factors." },
          { id: "p4", section: "Results", text: "Our findings indicate a statistically significant decline in average cereal yields of 3.8% per decade in regions experiencing above-average temperature increases. These losses are disproportionately concentrated in subtropical zones already facing water stress." },
          { id: "p5", section: "Discussion", text: "The adaptation strategies currently employed by farming communities show mixed efficacy. Crop diversification and drought-resistant varieties have demonstrated promising results, while irrigation infrastructure upgrades remain constrained by economic barriers in low-income regions." },
          { id: "p6", section: "Conclusion", text: "Addressing the agricultural impacts of climate change requires coordinated policy interventions, technology transfer, and financial support for vulnerable agricultural communities. Without systemic change, food insecurity will intensify considerably over the coming decades." }
        ]
      },
      {
        v: 2,
        note: "Expanded methodology section, added two new data sources",
        date: "Apr 14, 2026",
        author: "Aria Singh",
        commentCount: 3,
        content: [
          { id: "p1b", section: "Introduction", text: "Climate change poses one of the most significant threats to global agricultural systems. Rising temperatures, shifting precipitation patterns, and increasing frequency of extreme weather events are fundamentally altering the conditions under which food is produced worldwide." },
          { id: "p2b", section: "Introduction", text: "This paper examines the multifaceted impact of climate variability on crop yields, livestock productivity, and food security across different geographic regions, with particular focus on vulnerable communities in the Global South." },
          { id: "p3b", section: "Methodology", text: "Data was collected from 47 long-term agricultural monitoring stations across six continents, spanning observations from 1980 to 2024. Additional satellite-derived NDVI data and FAO crop reports were integrated to cross-validate station-level observations. Statistical analysis employed multivariate regression models to isolate climate variables from other confounding agricultural factors, with bootstrapped confidence intervals reported throughout." },
          { id: "p4b", section: "Results", text: "Our findings indicate a statistically significant decline in average cereal yields of 3.8% per decade in regions experiencing above-average temperature increases. These losses are disproportionately concentrated in subtropical zones already facing water stress." },
          { id: "p5b", section: "Discussion", text: "The adaptation strategies currently employed by farming communities show mixed efficacy. Crop diversification and drought-resistant varieties have demonstrated promising results, while irrigation infrastructure upgrades remain constrained by economic barriers in low-income regions." },
          { id: "p6b", section: "Conclusion", text: "Addressing the agricultural impacts of climate change requires coordinated policy interventions, technology transfer, and financial support for vulnerable agricultural communities. Without systemic change, food insecurity will intensify considerably over the coming decades." }
        ]
      }
    ],
    comments: [
      { id: "c1", paragraphId: "p3", section: "Methodology", author: "Dr. Nkemdirim", role: "mentor", text: "The methodology section would benefit from a clearer explanation of how you controlled for soil type variations across monitoring stations. This is a key confound.", time: "Apr 11, 10:42 AM", resolved: false },
      { id: "c2", paragraphId: "p4", section: "Results", author: "James Okafor", role: "peer", text: "The 3.8% figure is striking — could you add error bars or confidence intervals here? It would strengthen the statistical credibility of the claim.", time: "Apr 11, 2:15 PM", resolved: true },
      { id: "c3", paragraphId: "p5", section: "Discussion", author: "Dr. Nkemdirim", role: "mentor", text: "Strong observation about economic barriers. Consider referencing the 2023 IPCC AR6 report chapter on adaptation finance — it directly supports this point.", time: "Apr 12, 9:05 AM", resolved: false },
      { id: "c4", paragraphId: "p1", section: "Introduction", author: "Priya Menon", role: "peer", text: "Great opening hook. You might consider leading with a concrete statistic to immediately ground the reader in the scale of the problem.", time: "Apr 12, 3:30 PM", resolved: true },
      { id: "c5", paragraphId: "p6", section: "Conclusion", author: "James Okafor", role: "peer", text: "The conclusion feels a bit abrupt. Can you suggest specific policy mechanisms or name institutions that could lead the coordinated effort you're calling for?", time: "Apr 13, 11:20 AM", resolved: false }
    ]
  },
  {
    id: 2,
    title: "Neural Plasticity in Adolescent Learning",
    author: "Marcus Chen",
    status: "draft",
    currentVersion: 1,
    versions: [
      {
        v: 1,
        note: "First draft",
        date: "Apr 15, 2026",
        author: "Marcus Chen",
        commentCount: 0,
        content: [
          { id: "q1", section: "Abstract",     text: "This review examines the neurobiological mechanisms underlying heightened synaptic plasticity during adolescence, with implications for educational pedagogy and learning outcome optimization." },
          { id: "q2", section: "Introduction", text: "The adolescent brain undergoes profound structural and functional reorganization, characterized by extensive synaptic pruning and myelination of prefrontal circuits. This period of heightened neuroplasticity presents both unique opportunities and vulnerabilities for learning." },
          { id: "q3", section: "Background",   text: "Long-term potentiation (LTP) and long-term depression (LTD) are the primary cellular mechanisms of synaptic plasticity. During adolescence, NMDA receptor expression peaks in the hippocampus and prefrontal cortex, lowering the threshold for LTP induction." },
          { id: "q4", section: "Implications", text: "These neurobiological findings carry direct implications for classroom practice. Spaced repetition, interleaved practice, and emotionally-engaged learning activities appear to capitalize on the adolescent brain's heightened plasticity windows." }
        ]
      }
    ],
    comments: []
  },
  {
    id: 3,
    title: "The Economics of Universal Basic Income",
    author: "Sofia Reyes",
    status: "revised",
    currentVersion: 3,
    versions: [
      { v: 1, note: "Initial draft",                              date: "Mar 28, 2026", author: "Sofia Reyes", commentCount: 8, content: [] },
      { v: 2, note: "Addressed peer feedback on literature review", date: "Apr 2,  2026", author: "Sofia Reyes", commentCount: 4, content: [] },
      {
        v: 3,
        note: "Incorporated mentor suggestions; restructured Discussion",
        date: "Apr 9, 2026",
        author: "Sofia Reyes",
        commentCount: 2,
        content: [
          { id: "r1", section: "Introduction",    text: "Universal Basic Income (UBI) — a periodic cash payment delivered unconditionally to all citizens — has emerged as a prominent policy proposal in response to growing economic precarity, technological unemployment, and rising wealth inequality." },
          { id: "r2", section: "Literature Review", text: "Pilot programs in Finland, Kenya, and Stockton, California have produced nuanced results. While participants reported reduced stress and improved mental health outcomes, labor supply effects remain contested and vary significantly by design parameters." },
          { id: "r3", section: "Economic Analysis", text: "The fiscal cost of a meaningful UBI — defined here as payments above the poverty threshold — would require substantial revenue mobilization. Models suggest that a negative income tax design could deliver equivalent distributional outcomes at considerably lower gross cost." },
          { id: "r4", section: "Conclusion",      text: "UBI's promise as a transformative social policy depends heavily on its design, financing mechanism, and political economy. Evidence from pilots warrants cautious optimism, but robust longitudinal data from larger-scale implementations remains essential before definitive conclusions can be drawn." }
        ]
      }
    ],
    comments: [
      { id: "d1", paragraphId: "r2", section: "Literature Review",  author: "Dr. Vasquez", role: "mentor", text: "The Kenya GiveDirectly study deserves its own paragraph — the scale and duration make it methodologically distinct from the others.", time: "Apr 9, 9:00 AM", resolved: false },
      { id: "d2", paragraphId: "r3", section: "Economic Analysis",  author: "Leo Park",     role: "peer",   text: "Excellent distinction between UBI and negative income tax. Could you add a brief note on how means-testing affects administrative costs?", time: "Apr 9, 2:45 PM", resolved: false }
    ]
  }
];


/* ═══════════════════════════════════════════════════════════════
   3. APP STATE
   These variables track what the user is currently looking at.
═══════════════════════════════════════════════════════════════ */
let activeDocId          = null;   // id of the currently selected document
let activeTab            = "document"; // "document" or "history"
let selectedParagraphId  = null;   // id of the paragraph the user clicked
let selectedParagraphSection = null; // section name of that paragraph
let aiSuggestedContent   = null;   // AI-generated revision text (if any)


/* ═══════════════════════════════════════════════════════════════
   4. TOAST NOTIFICATIONS
   Displays a small pop-up message at the bottom-right of the
   screen for 3.5 seconds, then removes itself.
═══════════════════════════════════════════════════════════════ */

/**
 * @param {string} msg  - Text to display
 * @param {string} type - "success" | "error" | "ai"  (controls border colour)
 */
function showToast(msg, type = 'success') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();          // replace any existing toast

  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}


/* ═══════════════════════════════════════════════════════════════
   5. CLAUDE AI API HELPER
   A reusable function to send a prompt to the Claude API and
   return the text response.
═══════════════════════════════════════════════════════════════ */

/**
 * Calls the Anthropic Claude API.
 * @param {string} systemPrompt - Instructions that define Claude's role/behaviour
 * @param {string} userPrompt   - The actual request/content to process
 * @returns {string} Claude's text response
 */
async function callClaude(systemPrompt, userPrompt) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }]
    })
  });

  if (!response.ok) throw new Error(`API error ${response.status}`);

  const data = await response.json();
  // data.content is an array of blocks; we join all text blocks together
  return data.content.map(b => b.text || '').join('');
}


/* ═══════════════════════════════════════════════════════════════
   6. AI REVIEW
   When the user clicks "✦ AI Review", this function:
     1. Shows a loading spinner in the comment panel
     2. Sends the document text + existing comments to Claude
     3. Asks Claude to return exactly 3 JSON comment objects
     4. Parses the JSON and inserts the comments into the document
     5. Re-renders the UI and saves to storage
═══════════════════════════════════════════════════════════════ */
async function runAIReview() {
  const doc = getActiveDoc();
  if (!doc) return;

  const version = doc.versions.find(v => v.v === doc.currentVersion);
  if (!version || !version.content || version.content.length === 0) {
    showToast('No content to review.', 'error');
    return;
  }

  // --- Show loading indicator ---
  const commentList = document.getElementById('commentList');
  if (!commentList) return;

  const thinkingEl = document.createElement('div');
  thinkingEl.className = 'ai-thinking';
  thinkingEl.id = 'aiThinking';
  thinkingEl.innerHTML = '<div class="ai-spinner"></div> AI Reviewer is reading the document…';
  commentList.prepend(thinkingEl);

  const btnAI = document.getElementById('btnAIReview');
  if (btnAI) { btnAI.disabled = true; btnAI.textContent = '✦ Reviewing…'; }

  try {
    // Build a plain-text version of the document for the prompt
    const docText = version.content
      .map(p => `[${p.section}]\n${p.text}`)
      .join('\n\n');

    // Include existing open comments so Claude avoids duplicating them
    const openComments = doc.comments
      .filter(c => !c.resolved)
      .map(c => `- [${c.section}] ${c.author}: "${c.text}"`)
      .join('\n') || 'None';

    const systemPrompt = `You are an expert academic peer reviewer on PeerScript, a collaborative document review platform. You provide specific, constructive, scholarly feedback on academic writing. Your comments are precise, actionable, and reference specific parts of the document. You write like a thoughtful mentor — encouraging but rigorous.`;

    const userPrompt = `Please review this academic document and provide 3 distinct, specific comments. Each comment should target a different section and address different aspects (e.g., argument strength, evidence, clarity, structure, citations).

Document Title: "${doc.title}"
Author: ${doc.author}

Document Content:
${docText}

Existing open comments (don't duplicate these):
${openComments}

Return EXACTLY 3 comments in this JSON format (no markdown, no extra text):
[
  {"section": "Section Name", "paragraphHint": "first few words of targeted paragraph", "text": "Your detailed comment here"},
  {"section": "Section Name", "paragraphHint": "first few words of targeted paragraph", "text": "Your detailed comment here"},
  {"section": "Section Name", "paragraphHint": "first few words of targeted paragraph", "text": "Your detailed comment here"}
]`;

    const raw = await callClaude(systemPrompt, userPrompt);

    // Parse the JSON response (strip any stray markdown fences)
    let comments;
    try {
      const clean = raw.replace(/```json|```/g, '').trim();
      comments = JSON.parse(clean);
    } catch (e) {
      throw new Error('Could not parse AI response');
    }

    // Build a timestamp string for the new comments
    const now = new Date();
    const timeStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      + ', ' + now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    // Match each AI comment to the closest paragraph in the document
    comments.forEach((c, i) => {
      const para = version.content.find(p =>
        p.section.toLowerCase() === c.section.toLowerCase() ||
        p.text.toLowerCase().startsWith((c.paragraphHint || '').toLowerCase().slice(0, 20))
      ) || version.content[i % version.content.length];  // fallback to i-th paragraph

      doc.comments.unshift({
        id: 'ai_' + Date.now() + '_' + i,
        paragraphId: para ? para.id : 'general',
        section: c.section,
        author: 'Claude AI',
        role: 'ai',
        text: c.text,
        time: timeStr,
        resolved: false
      });
    });

    // Move document to "review" status if it was just a draft
    if (doc.status === 'draft') doc.status = 'review';

    thinkingEl.remove();
    renderSidebar();
    renderMain();
    saveDocs();
    showToast('✦ AI added 3 peer review comments', 'ai');

  } catch (err) {
    thinkingEl.remove();
    if (btnAI) { btnAI.disabled = false; btnAI.textContent = '✦ AI Review'; }
    showToast('AI review failed: ' + err.message, 'error');
    console.error(err);
  }
}


/* ═══════════════════════════════════════════════════════════════
   7. AI SUGGEST REVISION
   When the user clicks "✦ AI Suggest Revisions" inside the
   Revise modal:
     1. Sends the current textarea content + open comments to Claude
     2. Claude rewrites the document to address those comments
     3. Shows the suggestion in a preview box inside the modal
     4. User can then click "Apply" to copy it into the textarea
═══════════════════════════════════════════════════════════════ */
async function getAISuggestion() {
  const doc = getActiveDoc();
  if (!doc) return;

  const version = doc.versions.find(v => v.v === doc.currentVersion);
  if (!version || !version.content || version.content.length === 0) {
    showToast('No content to revise.', 'error');
    return;
  }

  const btn = document.getElementById('btnAISuggest');
  if (btn) { btn.disabled = true; btn.textContent = '✦ Generating…'; }

  const suggestBox  = document.getElementById('aiSuggestionBox');
  const suggestText = document.getElementById('aiSuggestionText');
  suggestBox.classList.remove('visible');
  suggestText.textContent = '';

  try {
    // Read the current content from the textarea (user may have edited it)
    const currentContent = document.getElementById('reviseContent').value.trim();

    const openComments = doc.comments
      .filter(c => !c.resolved)
      .map(c => `- [${c.section}] ${c.author} (${c.role}): "${c.text}"`)
      .join('\n') || 'No open comments.';

    const systemPrompt = `You are an expert writing coach helping a student revise their academic paper. You will rewrite the document to specifically address the open peer review comments, while preserving the author's voice and improving clarity and argument strength.`;

    const userPrompt = `Please revise this document to address the open comments below. Keep the [Section Name] format for each paragraph block.

Open Comments to Address:
${openComments}

Current Document:
${currentContent}

Return the full revised document text only, using [Section Name] paragraph format. Do not add any preamble or explanation — just the revised document text.`;

    const revised = await callClaude(systemPrompt, userPrompt);
    aiSuggestedContent = revised.trim();

    suggestText.textContent = aiSuggestedContent;
    suggestBox.classList.add('visible');
    showToast('✦ AI revision suggestion ready', 'ai');

  } catch (err) {
    showToast('AI suggestion failed: ' + err.message, 'error');
    console.error(err);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '✦ AI Suggest Revisions'; }
  }
}

/**
 * Copies the AI-suggested content into the revision textarea
 * and pre-fills the revision note.
 */
function applyAISuggestion() {
  if (!aiSuggestedContent) return;
  document.getElementById('reviseContent').value = aiSuggestedContent;
  document.getElementById('reviseNote').value = 'AI-assisted revision addressing open comments';
  document.getElementById('aiSuggestionBox').classList.remove('visible');
  showToast('AI suggestion applied to editor', 'success');
}


/* ═══════════════════════════════════════════════════════════════
   8. SIDEBAR RENDERING
   Rebuilds the list of documents in the left sidebar.
   Highlights the active document and shows open comment counts.
═══════════════════════════════════════════════════════════════ */
function renderSidebar() {
  const list = document.getElementById('docList');

  list.innerHTML = docs.map(d => {
    const openComments = d.comments.filter(c => !c.resolved).length;

    return `<div class="doc-item ${d.id === activeDocId ? 'active' : ''}" onclick="selectDoc(${d.id})">
      <div class="doc-item-title">${d.title}</div>
      <div class="doc-item-meta">
        <span class="status-badge status-${d.status}">${d.status}</span>
        <span style="font-size:0.72rem">v${d.currentVersion} · ${d.author.split(' ')[0]}</span>
        ${openComments > 0 ? `<div class="comment-count-dot">${openComments}</div>` : ''}
      </div>
    </div>`;
  }).join('');
}


/* ═══════════════════════════════════════════════════════════════
   9. DOCUMENT SELECTION
   Called when the user clicks a document row in the sidebar.
   Resets tab/paragraph state and triggers a full re-render.
═══════════════════════════════════════════════════════════════ */
function selectDoc(id) {
  activeDocId          = id;
  activeTab            = "document";
  selectedParagraphId  = null;
  selectedParagraphSection = null;
  renderSidebar();
  renderMain();
}

/** Returns the currently active document object, or undefined */
function getActiveDoc() {
  return docs.find(d => d.id === activeDocId);
}


/* ═══════════════════════════════════════════════════════════════
   10. MAIN AREA RENDERING
   Builds and injects the entire centre + right panel HTML.
   The centre shows either the document text or version history.
   The right panel always shows comments + the add-comment form.
═══════════════════════════════════════════════════════════════ */
function renderMain() {
  const mainArea = document.getElementById('mainArea');
  const doc = getActiveDoc();

  // No document selected — show empty state placeholder
  if (!doc) {
    mainArea.innerHTML = `<div class="empty-state">
      <div class="icon">📄</div>
      <h3>Select a document</h3>
      <p>Choose a document from the sidebar to begin.</p>
    </div>`;
    return;
  }

  const openCount     = doc.comments.filter(c => !c.resolved).length;
  const resolvedCount = doc.comments.filter(c =>  c.resolved).length;

  mainArea.innerHTML = `
    <div class="doc-area">
      <!-- Top toolbar: title, tabs, action buttons -->
      <div class="doc-toolbar">
        <div>
          <div class="doc-title-display">${doc.title}</div>
          <div class="doc-author">by ${doc.author} &nbsp;·&nbsp;
            <span class="status-badge status-${doc.status}">${doc.status}</span>
          </div>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <!-- Tab switcher -->
          <div class="tab-bar">
            <button class="tab-btn ${activeTab === 'document' ? 'active' : ''}"
                    onclick="switchTab('document')">Document</button>
            <button class="tab-btn ${activeTab === 'history'  ? 'active' : ''}"
                    onclick="switchTab('history')">History (${doc.versions.length})</button>
          </div>
          <button class="btn-ai-review" id="btnAIReview" onclick="runAIReview()">✦ AI Review</button>
          <button class="btn-revise" onclick="openRevise()">✏ Revise</button>
        </div>
      </div>

      <!-- Content: document paragraphs OR version timeline -->
      ${activeTab === 'document' ? renderDocumentView(doc) : renderHistoryView(doc)}
    </div>

    <!-- Right panel: comment list + add-comment form -->
    <div class="comment-panel">
      <div class="panel-header">
        <h3>💬 Comments</h3>
        <div class="comment-stats">
          <span class="stat-chip stat-open">${openCount} open</span>
          <span class="stat-chip stat-resolved">${resolvedCount} resolved</span>
          <span class="stat-chip stat-total">${doc.comments.length} total</span>
        </div>
      </div>
      <div class="comment-list" id="commentList">
        ${renderComments(doc)}
      </div>
      <div class="add-comment-form" id="commentForm">
        ${renderCommentForm(doc)}
      </div>
    </div>`;
}

/**
 * Returns the HTML for the document's paragraphs, grouped by section.
 * Paragraphs that have open comments get a teal left border.
 * Clicking any paragraph targets it for commenting.
 */
function renderDocumentView(doc) {
  const version = doc.versions.find(v => v.v === doc.currentVersion);

  if (!version || !version.content || version.content.length === 0) {
    return `<div style="text-align:center;padding:60px;color:var(--ink-muted);font-style:italic">
      No content available for this version.
    </div>`;
  }

  // Build a Set of paragraph IDs that have open comments
  const commentedParagraphIds = new Set(
    doc.comments.filter(c => !c.resolved).map(c => c.paragraphId)
  );

  let sectionsRendered = new Set();
  let html = `<div class="doc-paper">
    <h1>${doc.title}</h1>
    <div class="byline">by ${doc.author} · Version ${doc.currentVersion}</div>`;

  version.content.forEach(p => {
    // Print a section heading the first time we see each section name
    if (!sectionsRendered.has(p.section)) {
      html += `<div class="section-heading">${p.section}</div>`;
      sectionsRendered.add(p.section);
    }

    const hasComment = commentedParagraphIds.has(p.id);
    const safeSection = p.section.replace(/'/g, "\\'"); // escape for inline onclick

    html += `<div class="doc-paragraph-wrap">
      <div class="doc-paragraph ${hasComment ? 'has-comment' : ''}"
           onclick="selectParagraph('${p.id}', '${safeSection}')">
        ${p.text}
      </div>
      <!-- "+" button that appears on hover to trigger commenting -->
      <div class="add-comment-hint"
           onclick="selectParagraph('${p.id}', '${safeSection}')">+</div>
    </div>`;
  });

  html += `</div>`;
  return html;
}

/**
 * Returns the HTML for the version history timeline,
 * most recent version first.
 */
function renderHistoryView(doc) {
  if (doc.versions.length === 0) {
    return `<div style="text-align:center;padding:60px;color:var(--ink-muted);font-style:italic">
      No version history yet.
    </div>`;
  }

  const sorted = [...doc.versions].sort((a, b) => b.v - a.v); // newest first
  let html = `<div class="history-list">`;

  sorted.forEach(v => {
    const isCurrent = v.v === doc.currentVersion;
    html += `<div class="history-item ${isCurrent ? 'current' : ''}">
      <div class="version-bubble">v${v.v}</div>
      <div class="history-detail">
        <div class="history-note">${v.note}</div>
        <div class="history-meta">
          <span>📅 ${v.date}</span>
          <span>✍ ${v.author}</span>
          <span>💬 ${v.commentCount} comments</span>
        </div>
      </div>
      ${isCurrent
        ? `<span style="font-size:0.75rem;color:var(--teal);font-weight:600;font-family:'DM Mono',monospace">CURRENT</span>`
        : `<button class="btn-secondary" style="font-size:0.75rem;padding:5px 12px"
                   onclick="restoreVersion(${v.v})">Restore</button>`
      }
    </div>`;
  });

  html += `</div>`;
  return html;
}


/* ═══════════════════════════════════════════════════════════════
   11. COMMENT RENDERING
   Renders all comment cards (open first, then resolved section)
   and the add-comment form at the bottom of the panel.
═══════════════════════════════════════════════════════════════ */

/** Returns HTML for all comment cards in this document */
function renderComments(doc) {
  const open     = doc.comments.filter(c => !c.resolved);
  const resolved = doc.comments.filter(c =>  c.resolved);

  if (doc.comments.length === 0) {
    return `<div style="text-align:center;padding:24px;color:var(--ink-faint);font-size:0.85rem;font-style:italic">
      No comments yet. Click a paragraph to add one, or use AI Review.
    </div>`;
  }

  let html = '';
  open.forEach(c     => { html += renderCommentCard(c); });

  if (resolved.length > 0) {
    html += `<div class="resolved-section-label">✓ Resolved (${resolved.length})</div>`;
    resolved.forEach(c => { html += renderCommentCard(c); });
  }

  return html;
}

/**
 * Returns HTML for a single comment card.
 * AI comments get a purple tint; resolved comments are dimmed.
 */
function renderCommentCard(c) {
  const isAI     = c.role === 'ai';
  const initials = isAI
    ? '✦'
    : c.author.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return `<div class="comment-card ${c.resolved ? 'resolved' : ''} ${isAI ? 'ai-comment' : ''}">
    <div class="comment-card-header">
      <div class="commenter-avatar avatar-${c.role}">${initials}</div>
      <div class="commenter-info">
        <div class="commenter-name">${c.author}</div>
        <div class="comment-time">${c.time}</div>
      </div>
      <span class="role-tag role-${c.role}">${c.role}</span>
    </div>
    <div class="comment-section-tag">📍 ${c.section}</div>
    <div class="comment-body">${c.text}</div>
    ${!c.resolved
      ? `<button class="btn-resolve" onclick="resolveComment('${c.id}')">✓ Resolve</button>`
      : `<span style="font-size:0.73rem;color:var(--teal);font-weight:600">✓ Resolved</span>`
    }
  </div>`;
}

/**
 * Returns HTML for the add-comment form.
 * If a paragraph is selected, shows a hint bar with its section name.
 */
function renderCommentForm(doc) {
  const hint = selectedParagraphId
    ? `<div class="form-section-hint">Adding comment on: <strong>${selectedParagraphSection}</strong></div>`
    : `<div style="font-size:0.8rem;color:var(--ink-faint);text-align:center;padding:8px 0;font-style:italic">
         Click a paragraph above to target your comment
       </div>`;

  return `<div>
    <label class="form-label">Add Comment</label>
    ${hint}
    <div class="form-row">
      <div class="form-group">
        <input class="form-input" id="commentAuthor" placeholder="Your name" style="margin-bottom:0" />
      </div>
      <div class="form-group">
        <select class="form-select" id="commentRole" style="margin-bottom:0">
          <option value="peer">Peer</option>
          <option value="mentor">Mentor</option>
        </select>
      </div>
    </div>
    <textarea class="form-textarea" id="commentText" placeholder="Write your feedback…"></textarea>
    <button class="btn-submit" onclick="addComment()">Post Comment</button>
  </div>`;
}


/* ═══════════════════════════════════════════════════════════════
   12. USER ACTIONS
   Functions triggered by user interactions in the main area.
═══════════════════════════════════════════════════════════════ */

/** Switch between "Document" and "History" tab */
function switchTab(tab) {
  activeTab = tab;
  renderMain();
}

/**
 * Called when the user clicks a paragraph or the "+" hint button.
 * Stores the target and refreshes the comment form to show the hint bar.
 */
function selectParagraph(pid, section) {
  selectedParagraphId      = pid;
  selectedParagraphSection = section;

  const doc = getActiveDoc();
  document.getElementById('commentForm').innerHTML = renderCommentForm(doc);
  document.getElementById('commentAuthor').focus();
}

/**
 * Reads the add-comment form, validates it, creates a new comment
 * object, and pushes it into the active document's comments array.
 */
function addComment() {
  const doc = getActiveDoc();
  if (!doc) return;

  const author = document.getElementById('commentAuthor').value.trim();
  const text   = document.getElementById('commentText').value.trim();
  const role   = document.getElementById('commentRole').value;

  if (!author || !text) {
    alert('Please enter your name and comment text.');
    return;
  }

  // Default to the first paragraph if none is explicitly selected
  const paragraphId  = selectedParagraphId
    || (doc.versions.find(v => v.v === doc.currentVersion)?.content[0]?.id || 'general');
  const section = selectedParagraphSection || 'General';

  // Build a human-readable timestamp
  const now = new Date();
  const timeStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    + ', ' + now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  // Add the new comment at the top of the list
  doc.comments.unshift({
    id: 'c' + Date.now(),
    paragraphId, section, author, role, text,
    time: timeStr, resolved: false
  });

  // Promote "draft" documents to "review" once they receive a comment
  if (doc.status === 'draft') doc.status = 'review';

  // Reset paragraph target
  selectedParagraphId      = null;
  selectedParagraphSection = null;

  saveDocs();
  renderSidebar();
  renderMain();
}

/**
 * Marks a specific comment as resolved.
 * @param {string} cid - The comment's unique id
 */
function resolveComment(cid) {
  const doc = getActiveDoc();
  if (!doc) return;

  const c = doc.comments.find(x => x.id === cid);
  if (c) c.resolved = true;

  saveDocs();
  renderMain();
}


/* ═══════════════════════════════════════════════════════════════
   13. REVISE MODAL
   Lets the user edit the document content and save it as a new
   version. The textarea uses a simple [Section Name] format.
═══════════════════════════════════════════════════════════════ */

/** Opens the revise modal and pre-fills the textarea with current content */
function openRevise() {
  const doc = getActiveDoc();
  if (!doc) return;

  const version = doc.versions.find(v => v.v === doc.currentVersion);
  const openCount = doc.comments.filter(c => !c.resolved).length;

  // Convert structured paragraphs back to [Section]\nText format
  const content = version?.content?.map(p => `[${p.section}]\n${p.text}`).join('\n\n') || '';
  document.getElementById('reviseContent').value = content;
  document.getElementById('reviseNote').value = '';

  // Reset any previous AI suggestion
  aiSuggestedContent = null;
  document.getElementById('aiSuggestionBox').classList.remove('visible');

  // Show warning banner if there are unresolved comments
  const banner = document.getElementById('reviseCommentBanner');
  if (openCount > 0) {
    banner.style.display = 'flex';
    banner.innerHTML = `⚠ ${openCount} open comment${openCount > 1 ? 's' : ''} — consider addressing ${openCount > 1 ? 'them' : 'it'} in this revision.`;
  } else {
    banner.style.display = 'none';
  }

  document.getElementById('reviseModal').style.display = 'flex';
}

/** Closes the revise modal */
function closeRevise() {
  document.getElementById('reviseModal').style.display = 'none';
}

/**
 * Reads the textarea, parses the [Section]\nText blocks,
 * creates a new version object, and saves it.
 */
function saveRevision() {
  const doc = getActiveDoc();
  if (!doc) return;

  const rawContent = document.getElementById('reviseContent').value.trim();
  const note = document.getElementById('reviseNote').value.trim() || 'Revision';

  if (!rawContent) { alert('Content cannot be empty.'); return; }

  // Split on blank lines, then parse each block for [Section Name]
  const lines   = rawContent.split('\n\n');
  const content = [];

  lines.forEach((block, i) => {
    const match = block.match(/^\[(.+?)\]\n([\s\S]+)$/);
    if (match) {
      content.push({
        id:      'p_' + Date.now() + '_' + i,
        section: match[1],
        text:    match[2].trim()
      });
    } else if (block.trim()) {
      // No [Section] tag — default label
      content.push({
        id:      'p_' + Date.now() + '_' + i,
        section: 'Content',
        text:    block.trim()
      });
    }
  });

  // Create the new version number
  const newV = doc.currentVersion + 1;
  const now  = new Date();
  const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  doc.versions.push({
    v: newV, note, date: dateStr,
    author: doc.author,
    commentCount: doc.comments.filter(c => !c.resolved).length,
    content
  });
  doc.currentVersion = newV;
  doc.status = 'revised';

  closeRevise();
  saveDocs();
  renderSidebar();
  renderMain();
  showToast('Revision saved — v' + newV);
}


/* ═══════════════════════════════════════════════════════════════
   14. VERSION HISTORY — RESTORE
   Creates a new version that is a copy of an older version,
   so the history log is never destructively modified.
═══════════════════════════════════════════════════════════════ */
function restoreVersion(v) {
  const doc = getActiveDoc();
  if (!doc) return;
  if (!confirm(`Restore to version ${v}? The current version will remain in history.`)) return;

  const srcVersion = doc.versions.find(ver => ver.v === v);
  if (!srcVersion) return;

  const newV = doc.currentVersion + 1;
  const now  = new Date();

  doc.versions.push({
    v: newV,
    note:         `Restored from v${v}`,
    date:         now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    author:       doc.author,
    commentCount: 0,
    content:      JSON.parse(JSON.stringify(srcVersion.content)) // deep copy
  });

  doc.currentVersion = newV;
  doc.status = 'revised';
  activeTab = 'document';

  saveDocs();
  renderSidebar();
  renderMain();
}


/* ═══════════════════════════════════════════════════════════════
   15. UPLOAD MODAL
   Lets the user submit a new document by typing/pasting text
   or selecting a .txt / .md file.
═══════════════════════════════════════════════════════════════ */
function openUploadModal() {
  document.getElementById('uploadModal').style.display = 'flex';
}

function closeUploadModal() {
  document.getElementById('uploadModal').style.display = 'none';
  document.getElementById('uploadTitle').value   = '';
  document.getElementById('uploadAuthor').value  = '';
  document.getElementById('uploadContent').value = '';
}

/**
 * Reads a selected file, extracts its name as the default title,
 * and loads its text content into the uploadContent textarea.
 */
function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  // Derive a human-readable title from the filename
  document.getElementById('uploadTitle').value =
    file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ');

  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById('uploadContent').value = ev.target.result;
  };
  reader.readAsText(file);
}

/**
 * Validates the upload form, builds a new document object,
 * adds it to the docs array, and selects it immediately.
 */
function submitUpload() {
  const title  = document.getElementById('uploadTitle').value.trim();
  const author = document.getElementById('uploadAuthor').value.trim();
  const raw    = document.getElementById('uploadContent').value.trim();

  if (!title || !author) {
    alert('Please fill in title and author.');
    return;
  }

  // Split content into paragraphs on blank lines
  const paragraphs = raw
    ? raw.split(/\n\n+/).filter(p => p.trim())
    : ["[No content provided — edit this document to add your text.]"];

  const content = paragraphs.map((p, i) => ({
    id:      'd_' + Date.now() + '_' + i,
    section: 'Content',
    text:    p.trim()
  }));

  const newDoc = {
    id: Date.now(),
    title, author,
    status: 'draft',
    currentVersion: 1,
    versions: [{
      v: 1, note: 'Initial submission',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      author, commentCount: 0, content
    }],
    comments: []
  };

  docs.unshift(newDoc);   // add to beginning of list
  closeUploadModal();
  saveDocs();
  selectDoc(newDoc.id);
  showToast('Document uploaded! Try "✦ AI Review" to get instant feedback.');
}


/* ═══════════════════════════════════════════════════════════════
   16. DRAG & DROP
   Allows the user to drag a file onto the upload zone.
═══════════════════════════════════════════════════════════════ */
const uploadZone = document.getElementById('uploadZone');
if (uploadZone) {
  uploadZone.addEventListener('dragover', e => {
    e.preventDefault();
    uploadZone.classList.add('drag-over');
  });
  uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('drag-over');
  });
  uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');

    const file = e.dataTransfer.files[0];
    if (file) {
      document.getElementById('uploadTitle').value =
        file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ');
      const reader = new FileReader();
      reader.onload = ev => {
        document.getElementById('uploadContent').value = ev.target.result;
      };
      reader.readAsText(file);
    }
  });
}


/* ═══════════════════════════════════════════════════════════════
   17. MODAL BACKDROP CLOSE
   Clicking the semi-transparent backdrop dismisses the modal.
═══════════════════════════════════════════════════════════════ */
document.getElementById('reviseModal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeRevise();
});
document.getElementById('uploadModal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeUploadModal();
});


/* ═══════════════════════════════════════════════════════════════
   18. INITIALISATION
   Loads any previously saved data from storage, then renders
   the sidebar and selects the first document automatically.
═══════════════════════════════════════════════════════════════ */
async function init() {
  const saved = await loadDocs();
  if (saved && saved.length > 0) {
    docs = saved;
    showToast('📂 Your saved documents loaded', 'success');
  }
  renderSidebar();
  selectDoc(docs[0]?.id || 1);
}

init();   // kick everything off
