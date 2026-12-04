# Лабораторна робота № 6
## Сервіс скорочення посилань на Express.js

### Технології
- Node.js 24
- Express.js 5
- PostgreSQL 17
- pg-promise
- Docker Compose
- OpenAPI 3.0.3
- Swagger UI

### Запуск проєкту

1. Клонувати репозиторій:

```bash
git clone https://github.com/TetianaKavetska/lab6.git
cd lab6
```

2. Створити файл налаштувань:

```bash
cp .env.sample .env
```

3. Вказати власний пароль у POSTGRES_PASSWORD
у файлі .env.

4. Запустити контейнери:

```bash
docker compose up --build -d
```

### Доступ до сервісу

- Swagger UI: http://localhost:8080/docs
- Health check: http://localhost:8080/health

### Функціональність

- Створення коротких посилань.
- Автоматична генерація короткого коду.
- Підтримка власного alias.
- Отримання списку посилань.
- Редагування та видалення.
- Перенаправлення та підрахунок переходів.

### Збереження даних

Дані PostgreSQL зберігаються у Docker Volume
postgres_data.

### Зупинка сервісу

```bash
docker compose down
```

### Тестування

Специфікація API міститься у файлі openapi.yaml.
Команди тестування містяться у файлі test.txt.
