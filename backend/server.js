require('dotenv').config();
const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');
const { initSocket } = require('./services/socket');
const { startScheduler } = require('./services/taskService');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not defined in .env');
    await connectDB();
    const server = http.createServer(app);
    initSocket(server);
    startScheduler(); // overdue flagging + due-date reminders
    server.listen(PORT, () => {
      console.log(`MarketPulse API running on http://localhost:${PORT}`);
      console.log(`Demo website:            http://localhost:${PORT}/demo/index.html`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();
