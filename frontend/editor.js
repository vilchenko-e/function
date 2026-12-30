import { materials } from './api.js';

const editor = document.querySelector('#editor');
const form = editor.querySelector('form');
const submit = form.querySelector('button');
const count = form.querySelector('output');
const warning = form.querySelector('[role=alert]');
const limit = 16000;

function values() {
  const { title, content, sources } = form.elements;
  return { title: title.value.trim(), content: content.value.trim(), sources: sources.value.trim() };
}

function updateCount() {
  // Python считает кодовые точки. Обычная length в JS дважды учитывает часть символов.
  const length = Object.values(values()).reduce((size, value) => size + Array.from(value).length, 0);
  count.textContent = length.toLocaleString('ru-RU') + ' / 16 000';
  count.classList.toggle('over', length > limit);
  warning.hidden = true;
  return length;
}

function warn(text) {
  warning.textContent = text;
  warning.hidden = false;
}

form.oninput = updateCount;

export function openEditor(item, onSaved) {
  const heading = item ? 'Редактировать материал' : 'Создать материал';
  const back = item ? '#/material/' + item.id : '#/';
  document.title = heading + ' · Функция';
  editor.querySelector('h1').textContent = heading;
  editor.querySelector('.back').textContent = item ? '← К материалу' : '← Все материалы';
  for (const link of editor.querySelectorAll('a')) link.href = back;
  for (const key of ['title', 'content', 'sources']) {
    form.elements[key].value = item?.[key] ?? '';
  }
  updateCount();
  editor.hidden = false;
  form.elements.title.focus();

  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const record = values();
    if (!record.title) {
      warn('Введите название материала.');
      form.elements.title.focus();
      return;
    }
    if (updateCount() > limit) {
      warn('Сократите материал до 16 000 символов вместе с названием и источниками.');
      return;
    }
    const route = location.hash;
    submit.disabled = true;
    try {
      const result = item ? await materials.update(item.id, record) : await materials.create(record);
      if (location.hash === route) onSaved(result);
    } catch (problem) {
      if (location.hash === route) warn(problem.message);
    } finally {
      submit.disabled = false;
    }
  };
}

export function prepareRemoval(item, onRemoved) {
  const dialog = document.querySelector('#remove');
  const confirm = dialog.querySelector('#confirm');
  const problem = dialog.querySelector('[role=alert]');
  document.querySelector('#delete').onclick = () => {
    problem.hidden = true;
    dialog.querySelector('strong').textContent = item.title;
    dialog.showModal();
  };
  confirm.onclick = async () => {
    confirm.disabled = true;
    try {
      await materials.remove(item.id);
      if (location.hash === '#/material/' + item.id) {
        dialog.close();
        onRemoved();
      }
    } catch (error) {
      problem.textContent = error.message;
      problem.hidden = false;
    } finally {
      confirm.disabled = false;
    }
  };
}
