const express = require('express');
const multer = require('multer');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const { MongoClient } = require('mongodb');
const { processingQueue } = require('./queue'); // Import the queue
const Redis = require('ioredis'); // Import ioredis
const { spawn } = require('child_process');

const app = express();
const port = 3001;

// ===== MongoDB Connection =====
const uri = "mongodb://localhost:27017/VisioLink";
const client = new MongoClient(uri);

async function connectToMongo() {
  try {
    await client.connect();
    console.log("Connected to MongoDB");
  } catch (e) {
    console.error("Could not connect to MongoDB", e);
  }
}
connectToMongo();

// ===== Redis Connection =====
const redis = new Redis({ host: 'localhost', port: 6379 });
redis.on('connect', () => console.log('Connected to Redis for caching'));
redis.on('error', (err) => console.error('Redis caching error:', err));

// ===== Middleware =====
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

// ===== File Upload Setup =====
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');

// ===== Routes =====

// Upload endpoint
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { fileTypeFromFile } = await import('file-type');
    const fileType = await fileTypeFromFile(req.file.path);
    res.send({ message: 'File uploaded successfully', file: req.file, fileType });
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Error processing file' });
  }
});

// Ask endpoint
app.post('/ask', async (req, res) => {
  const { question, filePath, fileType } = req.body;
  try {
    const job = await processingQueue.add('askJob', { type: 'ask', question, filePath, fileType });
    res.send({ jobId: job.id });
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Error adding ask job to queue' });
  }
});

// Translate endpoint
app.post('/translate', async (req, res) => {
  const { text, targetLanguage } = req.body;
  try {
    const job = await processingQueue.add('translateJob', { type: 'translate', text, targetLanguage });
    res.send({ jobId: job.id });
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Error adding translate job to queue' });
  }
});

// Summarize endpoint
app.post('/summarize', async (req, res) => {
  const { text } = req.body;
  try {
    const job = await processingQueue.add('summarizeJob', { type: 'summarize', text });
    res.send({ jobId: job.id });
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Error adding summarize job to queue' });
  }
});

// Get job status and result
app.get('/job/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const job = await processingQueue.getJob(id);
    if (!job) {
      return res.status(404).send({ error: 'Job not found' });
    }
    const status = await job.getState();
    const result = job.returnvalue;
    const failedReason = job.failedReason;
    res.send({ id: job.id, status, result, failedReason });
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Error retrieving job status' });
  }
});

// Search endpoint with caching
app.post('/search', async (req, res) => {
  const { query } = req.body;
  const cacheKey = `search:${query}`;

  try {
    // Check cache
    const cachedResults = await redis.get(cacheKey);
    if (cachedResults) {
      console.log('Serving from cache');
      return res.send({ results: JSON.parse(cachedResults) });
    }

    let stdoutData = '';
    let stderrData = '';

    const embeddingProcess = spawn('python', ['process_embedding.py', query]);
    embeddingProcess.stdout.on('data', (data) => { stdoutData += data.toString(); });
    embeddingProcess.stderr.on('data', (data) => { stderrData += data.toString(); });

    embeddingProcess.on('close', async (code) => {
      if (code !== 0) {
        console.error(`Embedding process failed with code ${code}: ${stderrData}`);
        return res.status(500).send({ error: 'Error generating embedding for search query' });
      }

      try {
        const queryEmbeddingResult = JSON.parse(stdoutData);
        const queryEmbedding = queryEmbeddingResult.embedding;

        const collection = client.db("visiolink_ai").collection("knowledge_objects");
        const results = await collection.aggregate([
          { $addFields: { similarity: { $dot: ["$embedding", queryEmbedding] } } },
          { $sort: { similarity: -1 } },
          { $limit: 10 }
        ]).toArray();

        await redis.set(cacheKey, JSON.stringify(results), 'EX', 3600);
        res.send({ results });
      } catch (err) {
        console.error(`Search processing error: ${err}`);
        res.status(500).send({ error: 'Error performing search' });
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Error performing search' });
  }
});

// ===== Start Server =====
app.listen(port, () => {
  console.log('index.js is restarting...');
  console.log(`Backend server listening at http://localhost:${port}`);
});
