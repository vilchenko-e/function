# Функция

Локальная библиотека математических материалов. Начало разработки версии 0.1.0.

## Запуск в Windows

Из корня проекта в cmd выполните

```bat
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Состояние сервера доступно по адресу http://127.0.0.1:8000/api/health. Интерактивная документация находится на http://127.0.0.1:8000/docs. Остановить сервер можно сочетанием Ctrl+C.

Тесты запускаются командой `.venv\Scripts\python.exe -m unittest discover -s tests -v`.
