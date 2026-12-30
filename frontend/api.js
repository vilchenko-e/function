async function request(path, method = 'GET', record) {
  const options = { method };
  if (record) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(record);
  }

  let response;
  try {
    response = await fetch('/api/materials' + path, options);
  } catch {
    throw new Error('Нет связи с приложением. Проверьте запуск сервера.');
  }
  if (response.status === 204) return;
  if (response.status === 422) throw new Error('Проверьте название и длину материала.');
  if (response.status >= 500) throw new Error('Ошибка сервера. Попробуйте ещё раз.');
  const result = await response.json();
  if (!response.ok) throw new Error(result.detail || 'Не удалось выполнить запрос.');
  return result;
}

export const materials = {
  list: () => request(''),
  get: id => request('/' + id),
  create: record => request('', 'POST', record),
  update: (id, record) => request('/' + id, 'PUT', record),
  remove: id => request('/' + id, 'DELETE'),
};
