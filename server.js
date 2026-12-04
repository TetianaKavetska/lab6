require('dotenv').config();

const express = require('express');
const pgp = require('pg-promise')();
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 8080;
const BASE_URL = 'http://localhost:8080';

const db = pgp({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.POSTGRES_DB,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    connectionTimeoutMillis: 3000
});

app.use(express.json());

// Swagger UI
const specification = YAML.parse(
    fs.readFileSync(
        path.join(__dirname, 'openapi.yaml'),
        'utf8'
    )
);

app.use('/docs', swaggerUi.serve,
    swaggerUi.setup(specification));

// Перевірка URL
function isValidUrl(value) {
    if (typeof value !== 'string' ||
        !/^https?:\/\//.test(value)) {
        return false;
    }

    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol)
            && Boolean(url.hostname);
    } catch {
        return false;
    }
}

// Перевірка alias
function isValidAlias(alias) {
    return typeof alias === 'string' &&
        /^[a-zA-Z0-9_-]{3,32}$/.test(alias);
}

// Генерація короткого коду
function generateCode() {
    return crypto.randomBytes(3).toString('hex');
}

// Формування відповіді
function formatLink(link) {
    return {
        code: link.code,
        originalUrl: link.original_url,
        shortUrl: `${BASE_URL}/r/${link.code}`,
        createdAt: link.created_at,
        clicks: link.clicks
    };
}

// Обробка помилки бази даних
function databaseError(res, error) {
    console.error(error.message);

    return res.status(503).json({
        error: 'Database unavailable'
    });
}

// Health check
app.get('/health', async (req, res) => {
    try {
        await db.one('SELECT 1 AS result');

        res.status(200).json({
            status: 'ok',
            database: 'connected'
        });
    } catch {
        res.status(503).json({
            status: 'error',
            database: 'disconnected'
        });
    }
});

// Створення короткого посилання
app.post('/api/links', async (req, res) => {
    const { originalUrl, alias } = req.body || {};

    if (
        !isValidUrl(originalUrl) ||
        (alias !== undefined && !isValidAlias(alias)) ||
        Object.keys(req.body || {}).some(
            key => !['originalUrl', 'alias'].includes(key)
        )
    ) {
        return res.status(400).json({
            error: 'Invalid request data'
        });
    }

    try {
        while (true) {
            const code = alias ?? generateCode();

            const link = await db.oneOrNone(
                `INSERT INTO links (code, original_url)
                 VALUES ($1, $2)
                 ON CONFLICT (code) DO NOTHING
                 RETURNING *`,
                [code, originalUrl]
            );

            if (link) {
                return res
                    .location(`/api/links/${code}`)
                    .status(201)
                    .json(formatLink(link));
            }

            if (alias !== undefined) {
                return res.status(409).json({
                    error: 'Alias already exists'
                });
            }
        }
    } catch (error) {
        return databaseError(res, error);
    }
});

// Отримання всіх посилань
app.get('/api/links', async (req, res) => {
    try {
        const links = await db.any(
            'SELECT * FROM links ORDER BY created_at DESC'
        );

        res.status(200).json(links.map(formatLink));
    } catch (error) {
        return databaseError(res, error);
    }
});

// Отримання одного посилання
app.get('/api/links/:code', async (req, res) => {
    try {
        const link = await db.oneOrNone(
            'SELECT * FROM links WHERE code = $1',
            [req.params.code]
        );

        if (!link) {
            return res.status(404).json({
                error: 'Link not found'
            });
        }

        res.status(200).json(formatLink(link));
    } catch (error) {
        return databaseError(res, error);
    }
});

// Оновлення оригінальної адреси
app.patch('/api/links/:code', async (req, res) => {
    const { originalUrl } = req.body || {};

    if (
        !isValidUrl(originalUrl) ||
        Object.keys(req.body || {}).some(
            key => key !== 'originalUrl'
        )
    ) {
        return res.status(400).json({
            error: 'Invalid request data'
        });
    }

    try {
        const link = await db.oneOrNone(
            `UPDATE links
             SET original_url = $1
             WHERE code = $2
             RETURNING *`,
            [originalUrl, req.params.code]
        );

        if (!link) {
            return res.status(404).json({
                error: 'Link not found'
            });
        }

        res.status(200).json(formatLink(link));
    } catch (error) {
        return databaseError(res, error);
    }
});

// Видалення посилання
app.delete('/api/links/:code', async (req, res) => {
    try {
        const link = await db.oneOrNone(
            `DELETE FROM links
             WHERE code = $1
             RETURNING code`,
            [req.params.code]
        );

        if (!link) {
            return res.status(404).json({
                error: 'Link not found'
            });
        }

        res.status(204).end();
    } catch (error) {
        return databaseError(res, error);
    }
});

// Перенаправлення та підрахунок переходів
app.get('/r/:code', async (req, res) => {
    try {
        const link = await db.oneOrNone(
            `UPDATE links
             SET clicks = clicks + 1
             WHERE code = $1
             RETURNING original_url`,
            [req.params.code]
        );

        if (!link) {
            return res.status(404).json({
                error: 'Link not found'
            });
        }

        res.set('Cache-Control', 'no-store');
        res.location(link.original_url);
        res.status(302).end();
    } catch (error) {
        return databaseError(res, error);
    }
});

// Обробка некоректного JSON
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400) {
        return res.status(400).json({
            error: 'Invalid request data'
        });
    }

    next(err);
});

// Запуск сервера
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});