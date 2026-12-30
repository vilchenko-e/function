import { materials } from './api.js';

const library = document.querySelector('#library');
const reader = document.querySelector('#reader');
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
    </div>`;
  }
}

function showMaterial(item) {
  reader.querySelector('h1').textContent = item.title;
  reader.querySelector('.date').textContent = dates.format(new Date(item.updated_at));
  reader.querySelector('.content').textContent = item.content;
  const sources = reader.querySelector('.sources');
  sources.hidden = !item.sources;
  sources.textContent = 'Источники: ' + item.sources;
}

function showError(problem) {
  error.textContent = problem instanceof TypeError ? 'Нет связи с приложением. Проверьте запуск сервера.' : problem.message;
  error.hidden = false;
}

async function route() {
  const hash = location.hash || '#/';
  const match = hash.match(/^#\/material\/(\d+)$/);
  error.hidden = true;
  library.hidden = reader.hidden = true;
  document.title = 'Материалы · Функция';
  try {
    if (match) {
      const item = await materials.get(match[1]);
      if ((location.hash || '#/') !== hash) return;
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
document.querySelector('#help').onclick = () => document.querySelector('dialog').showModal();
window.addEventListener('hashchange', route);
route();
