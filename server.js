require('dotenv').config();

const express = require('express');
const pgp = require('pg-promise')();

const app = express();
const PORT = process.env.PORT || 8080;

const db = pgp({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.POSTGRES_DB,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    connectionTimeoutMillis: 3000
});

app.use(express.json());

app.get('/health', async (req, res) => {
    try {
        await db.one('SELECT 1 AS result');

        res.status(200).json({
            status: 'ok',
            database: 'connected'
        });
    } catch (error) {
        res.status(503).json({
            status: 'error',
            database: 'disconnected'
        });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
