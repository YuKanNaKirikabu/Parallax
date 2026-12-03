const secretLogo = document.getElementById('secret-logo');
const editorToggle = document.getElementById('editor-toggle');
const editorPanel = document.getElementById('editor-panel');
const addSectionButton = document.getElementById('add-section');
const saveContentButton = document.getElementById('save-content');
const saveStatus = document.getElementById('save-status');
const pageRoot = document.getElementById('parallax-world-of-ugg');

const numberColors = ['sc', 'ny', 'atw'];
const heroClasses = ['parallax-one', 'parallax-two', 'parallax-three'];

const state = {
  clickBuffer: [],
  editModeEnabled: false,
  data: null
};

function showStatus(message, isError = false) {
  saveStatus.textContent = message;
  saveStatus.classList.add('is-visible');
  saveStatus.classList.toggle('is-error', isError);
}

function trimToMaxLines(text, maxLines) {
  return text.replace(/\r/g, '').split('\n').slice(0, maxLines).join('\n');
}

function enforceLeadLimit(node) {
  const maxLines = Number(node.dataset.maxLines || 4);
  const trimmed = trimToMaxLines(node.innerText, maxLines);
  if (trimmed !== node.innerText.replace(/\r/g, '')) {
    node.innerText = trimmed;
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(node);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }
}

function insertPlainTextAtCursor(text) {
  if (document.queryCommandSupported && document.queryCommandSupported('insertText')) {
    document.execCommand('insertText', false, text);
    return;
  }

  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    return;
  }

  const range = selection.getRangeAt(0);
  range.deleteContents();
  range.insertNode(document.createTextNode(text));
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function setupEditableNode(node) {
  if (node.dataset.bound === 'true') {
    return;
  }

  node.dataset.bound = 'true';

  node.addEventListener('paste', (event) => {
    event.preventDefault();
    const plainText = event.clipboardData?.getData('text/plain') || '';
    insertPlainTextAtCursor(plainText);
    if (node.dataset.maxLines) {
      enforceLeadLimit(node);
    }
  });

  if (node.dataset.maxLines) {
    node.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') {
        return;
      }

      const maxLines = Number(node.dataset.maxLines || 4);
      const currentLines = node.innerText.replace(/\r/g, '').split('\n').length;
      if (currentLines >= maxLines) {
        event.preventDefault();
      }
    });

    node.addEventListener('input', () => {
      enforceLeadLimit(node);
    });
  }

  node.addEventListener('input', () => {
    const chapterIndex = Number(node.dataset.chapterIndex);
    const field = node.dataset.field;
    if (Number.isNaN(chapterIndex) || !field) {
      return;
    }

    let value = node.innerText.replace(/\r/g, '');
    if (field === 'lead') {
      value = trimToMaxLines(value, 4);
    }

    state.data.chapters[chapterIndex][field] = value;
  });
}

function applyEditMode() {
  document.body.classList.toggle('edit-mode', state.editModeEnabled);
  editorPanel.classList.toggle('is-visible', state.editModeEnabled);
  editorPanel.setAttribute('aria-hidden', String(!state.editModeEnabled));
  editorToggle.textContent = state.editModeEnabled ? 'Выключить редакцию' : 'Режим редакции';

  const editableNodes = document.querySelectorAll('.editable-text');
  editableNodes.forEach((node) => {
    node.setAttribute('contenteditable', String(state.editModeEnabled));
    node.setAttribute('spellcheck', 'false');
    setupEditableNode(node);
  });
}

function renderTitleSection() {
  const section = document.createElement('section');
  const title = document.createElement('div');
  title.className = 'title';

  const h3 = document.createElement('h3');
  h3.textContent = state.data.titleTop || "Let's have a little";
  const h1 = document.createElement('h1');
  h1.textContent = state.data.titleMain || 'ROMANCE';

  title.appendChild(h3);
  title.appendChild(h1);
  section.appendChild(title);
  return section;
}

function moveChapter(index, direction) {
  if (!state.data || !state.editModeEnabled) {
    return;
  }

  const target = index + direction;
  if (target < 0 || target >= state.data.chapters.length) {
    return;
  }

  const chapters = state.data.chapters;
  const temp = chapters[index];
  chapters[index] = chapters[target];
  chapters[target] = temp;

  renderPage();
  showStatus('Порядок блоков обновлён. Нажми Сохранить.');
}

function createMoveButton(symbol, label, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'section-move-btn';
  button.textContent = symbol;
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}

function renderChapter(chapter, index) {
  const wrapper = document.createElement('div');
  wrapper.className = 'chapter-group';
  wrapper.dataset.chapterIndex = String(index);

  const chapterNumber = index + 1;
  const heroClass = chapter.heroClass || heroClasses[index % heroClasses.length];
  const colorClass = numberColors[index % numberColors.length];

  const heroSection = document.createElement('section');
  const heroDiv = document.createElement('div');
  heroDiv.className = heroClass;
  heroDiv.style.backgroundImage = `url("${chapter.imagePath || '404.jpg'}")`;
  const heroTitle = document.createElement('h2');
  heroTitle.className = 'editable-text';
  heroTitle.dataset.chapterIndex = String(index);
  heroTitle.dataset.field = 'heroTitle';
  heroTitle.textContent = chapter.heroTitle || `Глава ${chapterNumber}`;
  heroDiv.appendChild(heroTitle);
  heroSection.appendChild(heroDiv);

  const blockSection = document.createElement('section');
  const block = document.createElement('div');
  block.className = 'block story-block';

  const top = document.createElement('div');
  top.className = 'story-top';

  const numberWrap = document.createElement('div');
  numberWrap.className = 'section-number-wrap';

  if (index > 0) {
    numberWrap.appendChild(
      createMoveButton('↑', 'Переместить раздел вверх', () => moveChapter(index, -1))
    );
  }

  const numberNode = document.createElement('span');
  numberNode.className = `first-character section-number ${colorClass}`;
  numberNode.textContent = String(chapterNumber);
  numberWrap.appendChild(numberNode);

  if (index < state.data.chapters.length - 1) {
    numberWrap.appendChild(
      createMoveButton('↓', 'Переместить раздел вниз', () => moveChapter(index, 1))
    );
  }

  const lead = document.createElement('p');
  lead.className = 'story-lead editable-text';
  lead.dataset.maxLines = '4';
  lead.dataset.chapterIndex = String(index);
  lead.dataset.field = 'lead';
  lead.textContent = chapter.lead || '';

  top.appendChild(numberWrap);
  top.appendChild(lead);

  const body = document.createElement('p');
  body.className = 'story-body editable-text';
  body.dataset.chapterIndex = String(index);
  body.dataset.field = 'body';
  body.textContent = chapter.body || '';

  const line = document.createElement('p');
  line.className = 'line-break margin-top-10';

  const footer = document.createElement('p');
  footer.className = 'story-footer editable-text';
  footer.dataset.chapterIndex = String(index);
  footer.dataset.field = 'footer';
  footer.textContent = chapter.footer || '';

  block.appendChild(top);
  block.appendChild(body);
  block.appendChild(line);
  block.appendChild(footer);
  blockSection.appendChild(block);

  wrapper.appendChild(heroSection);
  wrapper.appendChild(blockSection);
  return wrapper;
}

function renderPage() {
  if (!state.data) {
    return;
  }

  pageRoot.innerHTML = '';
  pageRoot.appendChild(renderTitleSection());

  state.data.chapters.forEach((chapter, index) => {
    pageRoot.appendChild(renderChapter(chapter, index));
  });

  applyEditMode();
}

async function loadContent() {
  const response = await fetch('/api/content', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('Не удалось загрузить content.json');
  }

  state.data = await response.json();
  if (!Array.isArray(state.data.chapters)) {
    state.data.chapters = [];
  }
  if (typeof state.data.counter !== 'number') {
    state.data.counter = state.data.chapters.length;
  }

  state.data.chapters = state.data.chapters.map((chapter, index) => ({
    ...chapter,
    imagePath: (chapter.imagePath || `${index + 1}.jpg`).trim() || '404.jpg'
  }));
}

async function saveContent() {
  const response = await fetch('/api/content', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(state.data)
  });

  if (!response.ok) {
    throw new Error('Ошибка записи content.json');
  }

  showStatus('Сохранено в content.json');
}

function unlockEditorButton() {
  if (!editorToggle.classList.contains('is-unlocked')) {
    editorToggle.classList.add('is-unlocked');
    editorToggle.setAttribute('aria-hidden', 'false');
  }
}

function lockEditorButton() {
  editorToggle.classList.remove('is-unlocked');
  editorToggle.setAttribute('aria-hidden', 'true');
  state.editModeEnabled = false;
  applyEditMode();
}

secretLogo.addEventListener('click', () => {
  const now = Date.now();
  state.clickBuffer = state.clickBuffer.filter((time) => now - time < 1200);
  state.clickBuffer.push(now);

  if (state.clickBuffer.length >= 3) {
    if (editorToggle.classList.contains('is-unlocked')) {
      lockEditorButton();
    } else {
      unlockEditorButton();
    }
    state.clickBuffer = [];
  }
});

editorToggle.addEventListener('click', () => {
  if (!editorToggle.classList.contains('is-unlocked')) {
    return;
  }

  state.editModeEnabled = !state.editModeEnabled;
  applyEditMode();
});

addSectionButton.addEventListener('click', () => {
  if (!state.editModeEnabled || !state.data) {
    return;
  }

  state.data.counter += 1;
  const chapterIndex = state.data.chapters.length;
  state.data.chapters.push({
    id: state.data.counter,
    heroClass: heroClasses[chapterIndex % heroClasses.length],
    imagePath: '404.jpg',
    heroTitle: `Новая глава ${chapterIndex + 1}`,
    lead: 'Короткий вводный текст, максимум 4 строки.',
    body: 'Основной текст раздела...',
    footer: 'Текст под чертой...'
  });

  renderPage();
  showStatus('Новый раздел добавлен (не забудь нажать Сохранить).');
});

saveContentButton.addEventListener('click', async () => {
  if (!state.data) {
    return;
  }

  try {
    await saveContent();
  } catch (error) {
    showStatus('Не удалось сохранить. Проверь, что страница запущена через start_parallax.bat.', true);
  }
});

(async () => {
  try {
    await loadContent();
    renderPage();
  } catch (error) {
    showStatus('Ошибка загрузки content.json. Запусти проект через start_parallax.bat.', true);
  }
})();
