const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS for all origins (useful for Flutter app integration)
app.use(cors());

// Log incoming requests for debugging
app.use(morgan('dev'));

// Parse incoming JSON requests
app.use(express.json());

// Rate limiting to prevent abuse (DDoS protection)
const rateLimit = require('express-rate-limit');
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // Limit each IP to 300 requests per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too Many Requests',
    message: 'Too many requests from this IP, please try again after 15 minutes.'
  }
});
app.use('/api', apiLimiter);

// Main routes
const musicRoutes = require('./routes/music');
app.use('/api', musicRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'NCT Music API Server is running successfully',
    timestamp: new Date().toISOString(),
  });
});

// Global error handler middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err.stack || err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message || 'An unexpected error occurred on the server',
  });
});

app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`  NCT Music API Backend Server is running!`);
  console.log(`  Port: http://localhost:${PORT}`);
  console.log(`  Health Check: http://localhost:${PORT}/health`);
  console.log(`=================================================`);
});
