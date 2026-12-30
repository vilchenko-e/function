async function request(path) {
  const response = await fetch('/api/materials' + path);
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || 'Ошибка при чтении материала.');
  return data;
}

export const materials = {
  list: () => request(''),
  get: id => request('/' + id),
};
