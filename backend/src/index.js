import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import helmet from 'helmet';
import { connect } from './db.js';
import authRouter from './routes/auth.js';
import syncRouter from './routes/sync.js';
import notesRouter from "./routes/notes.js";

import { optionalAuth, auth } from './middleware/auth.js';

const app = express();

// Enable CORS and JSON body parsing
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Connect to MongoDB
connect('mongodb://localhost:27017/mergeMammoth')
  .catch(err => {
    console.error('Failed to connect to MongoDB:', err);
    process.exit(1);
  });

// Disable certain helmet middlewares that might block local development
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// Configure CORS for development
app.use(cors({
  origin: 'http://localhost:5173', // Vite port
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-ID'],
  credentials: true
}));

app.use(bodyParser.json({ limit: '1mb' }));

// Auth routes don't need authentication
app.use('/api/auth', authRouter);

// Sync routes
app.use('/api/sync', syncRouter);
app.use("/api/notes", notesRouter);


const PORT = process.env.PORT || 4001;
const server = app.listen(PORT, () => console.log('Merge Mammoth backend listening on', PORT));

