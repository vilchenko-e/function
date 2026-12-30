import { materials } from './api.js';
import { openEditor, prepareRemoval } from './editor.js';

const library = document.querySelector('#library');
const reader = document.querySelector('#reader');
const editor = document.querySelector('#editor');
const search = library.querySelector('input');
const results = document.querySelector('#results');
const error = document.querySelector('#error');
const dates = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
let records = [];

function card(item) {
  const link = document.createElement('a');
  link.href = '#/material/' + item.id;
  link.className = 'card';
  const title = document.createElement('h2');
  title.textContent = item.title;
  const summary = document.createElement('p');
  summary.textContent = item.content || 'Открыть материал';
  const time = document.createElement('time');
  time.dateTime = item.updated_at;
  time.textContent = dates.format(new Date(item.updated_at));
  link.append(title, summary, time);
  return link;
}

function renderList() {
  const query = search.value.trim().toLowerCase();
  const shown = records.filter(item =>
    [item.title, item.content, item.sources].some(text => text.toLowerCase().includes(query))
  );
  document.querySelector('#count').textContent = records.length ? shown.length : '';
  results.replaceChildren(...shown.map(card));
  if (shown.length) return;

  if (query) {
    results.innerHTML = '<div class="empty"><h2>Ничего не найдено</h2><button class="quiet">Очистить поиск</button></div>';
    results.querySelector('button').onclick = () => {
      search.value = '';
      renderList();
      search.focus();
    };
  } else {
    results.innerHTML = `<div class="empty">
      <img src="./book.svg" width="290" height="141" alt="">
      <h2>Пока нет материалов</h2>
      <a class="quiet" href="#/new">Добавить первую запись →</a>
    </div>`;
  }
}

function showMaterial(item) {
  reader.querySelector('#edit').href = '#/material/' + item.id + '/edit';
  prepareRemoval(item, () => { location.hash = '#/'; });
  reader.querySelector('h1').textContent = item.title;
  reader.querySelector('.date').textContent = dates.format(new Date(item.updated_at));
  reader.querySelector('.content').textContent = item.content;
  const sources = reader.querySelector('.sources');
  sources.hidden = !item.sources;
  sources.textContent = 'Источники: ' + item.sources;
}

function showError(problem) {
  error.textContent = problem.message;
  error.hidden = false;
}

function afterSave(item) {
  search.value = '';
  location.hash = '#/material/' + item.id;
}

async function route() {
  document.querySelector('dialog[open]')?.close();
  const hash = location.hash || '#/';
  const match = hash.match(/^#\/material\/(\d+)(\/edit)?$/);
  error.hidden = true;
  library.hidden = reader.hidden = editor.hidden = true;
  document.querySelector('nav .button').hidden = hash === '#/new' || Boolean(match?.[2]);
  if (hash === '#/new') return openEditor(null, afterSave);
  document.title = 'Материалы · Функция';
  try {
    if (match) {
      const item = await materials.get(match[1]);
      if ((location.hash || '#/') !== hash) return;
      if (match[2]) return openEditor(item, afterSave);
      showMaterial(item);
      reader.hidden = false;
      document.title = item.title + ' · Функция';
    } else {
      const items = await materials.list();
      if ((location.hash || '#/') !== hash) return;
      records = items;
      renderList();
      library.hidden = false;
    }
  } catch (problem) {
    if ((location.hash || '#/') === hash) showError(problem);
  }
  window.scrollTo(0, 0);
}

search.oninput = renderList;
document.querySelector('#help').onclick = () => document.querySelector('#about').showModal();
window.addEventListener('hashchange', route);
route();
