/******************************************************************
 * CORE SETUP
 ******************************************************************/
const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');
const dotenv = require('dotenv');
const http = require('http');
const WebSocket = require('ws');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');

dotenv.config();

const app = express();
const port = process.env.PORT || 3200;
const server = http.createServer(app);

// Trust proxy for Render/load balancers
app.set('trust proxy', 1);

/******************************************************************
 * WEBSOCKET SETUP
 ******************************************************************/
const wss = new WebSocket.Server({ server });
let clients = [];

// Database Table Initialization
(async () => {
    const db = require('./config/db');
    try {
        await db.query(`
            CREATE TABLE IF NOT EXISTS reschedule_requests (
                id INT AUTO_INCREMENT PRIMARY KEY,
                appointment_id INT NOT NULL,
                appointment_table VARCHAR(50) NOT NULL,
                patient_name VARCHAR(255),
                patient_phone VARCHAR(20),
                \`current_date\` DATE,
                \`current_slot\` VARCHAR(50),
                requested_date DATE NOT NULL,
                requested_slot VARCHAR(50) NOT NULL,
                reason TEXT,
                status ENUM('pending','approved','rejected') DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Reschedule requests table initialized');

        await db.query(`
            CREATE TABLE IF NOT EXISTS slot_locks (
                id INT AUTO_INCREMENT PRIMARY KEY,
                date DATE NOT NULL,
                slot VARCHAR(50) NOT NULL,
                session_id VARCHAR(128) NOT NULL,
                phone VARCHAR(50) NULL,
                locked_until TIMESTAMP NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uq_slot_locks_date_slot (date, slot),
                INDEX idx_locked_until (locked_until),
                INDEX idx_session (session_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        console.log('✅ Slot locks table initialized');

        await db.query(`
            CREATE TABLE IF NOT EXISTS email_queue (
                id INT AUTO_INCREMENT PRIMARY KEY,
                recipient_email VARCHAR(255) NOT NULL,
                recipient_name VARCHAR(255),
                subject VARCHAR(255) NOT NULL,
                html_body LONGTEXT NOT NULL,
                text_body TEXT,
                email_type VARCHAR(50) NOT NULL DEFAULT 'general',
                status ENUM('pending', 'processing', 'sent', 'failed') DEFAULT 'pending',
                attempts INT DEFAULT 0,
                max_attempts INT DEFAULT 3,
                next_retry_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                last_error TEXT,
                provider_used VARCHAR(50),
                provider_message_id VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_status_retry (status, next_retry_at),
                INDEX idx_recipient (recipient_email)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        console.log('✅ Email queue table initialized');
    } catch (err) {
        console.error('❌ Failed to initialize database tables:', err);
    }
})();

// Start email queue background worker
const { startQueueWorker } = require('./utils/emailQueue');
if (process.env.NODE_ENV !== 'test') {
    startQueueWorker(15000);
}

wss.on('connection', ws => {
    clients.push(ws);
    ws.on('close', () => {
        clients = clients.filter(c => c !== ws);
    });
});

app.locals.notifyClients = (message) => {
    clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(message));
        }
    });
};

/******************************************************************
 * MIDDLEWARE
 ******************************************************************/
const { cloudflareMiddleware } = require('./middleware/cloudflare');
const { sessionHijackGuard } = require('./middleware/sessionGuard');

// Cloudflare Proxy & Headers Support
app.use(cloudflareMiddleware);

app.use(helmet({
    contentSecurityPolicy: {
        useDefaults: true,
        directives: {
            "upgrade-insecure-requests": null,
            "script-src": [
                "'self'", 
                "'unsafe-inline'", 
                "https://cdn.tailwindcss.com", 
                "https://code.jquery.com", 
                "https://stackpath.bootstrapcdn.com", 
                "https://cdn.jsdelivr.net", 
                "https://cdnjs.cloudflare.com", 
                "https://unpkg.com",
                "https://www.googletagmanager.com", 
                "https://www.google-analytics.com", 
                "https://ajax.googleapis.com", 
                "https://www.google.com",
                "https://challenges.cloudflare.com",
                "https://static.cloudflareinsights.com"
            ],
            "script-src-attr": ["'self'", "'unsafe-inline'"],
            "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com", "https://stackpath.bootstrapcdn.com", "https://cdn.jsdelivr.net", "https://www.googletagmanager.com"],
            "font-src": ["'self'", "data:", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
            "img-src": ["'self'", "data:", "https://*", "http://*"],
            "connect-src": [
                "'self'", 
                "ws:", 
                "wss:", 
                "https://cloudflareinsights.com",
                "https://static.cloudflareinsights.com",
                "https://*"
            ],
            "frame-src": [
                "'self'", 
                "https://www.youtube.com", 
                "https://youtube.com", 
                "https://www.google.com",
                "https://challenges.cloudflare.com"
            ],
        },
    },
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

const sessionSecret = process.env.SESSION_SECRET || 'movement-science-session-secret-fallback';
const jwtSecret = process.env.JWT_SECRET || 'movement-science-jwt-secret-fallback';

// Set to app locals for use in routes if needed
app.locals.jwtSecret = jwtSecret;

app.use(session({
    name: 'ms_sess_id', // Obscure tech stack and protect from generic connect.sid attacks
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true, // Reset maxAge on active requests
    cookie: {
        httpOnly: true, // Anti-XSS cookie protection
        secure: 'auto', // Automatically uses Secure cookie when on HTTPS / Cloudflare, but allows local dev
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Session Hijacking and Fixation Guard
app.use(sessionHijackGuard);

// Request Audit Logging
const { auditLogger } = require('./middleware/auditLogger');
app.use(auditLogger);

/******************************************************************
 * ROUTES
 ******************************************************************/
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');
const appointmentRoutes = require('./routes/appointments');

app.use('/', publicRoutes);
app.use('/', appointmentRoutes);
app.use('/admin', adminRoutes);

/******************************************************************
 * ERROR HANDLING
 ******************************************************************/
const errorHandler = require('./middleware/errorHandler');

app.use((req, res) => {
    res.status(404).render('error');
});

app.use(errorHandler);

/******************************************************************
 * SERVER START
 ******************************************************************/
if (process.env.NODE_ENV !== 'test') {
    server.listen(port, () => {
        console.log(`Server running on port ${port}`);
    });
}

module.exports = app;
module.exports.server = server;
