const { Queue, Worker, QueueEvents } = require('bullmq');
const { spawn } = require('child_process');
const path = require('path');
const { MongoClient } = require('mongodb');

// ===== MongoDB Setup =====
const uri = "mongodb://localhost:27017/VisioLink";
const client = new MongoClient(uri);

async function connectToMongo() {
  try {
    await client.connect();
    console.log("Connected to MongoDB from worker");
  } catch (e) {
    console.error("Could not connect to MongoDB from worker", e);
  }
}
connectToMongo();

// ===== Redis Connection for BullMQ =====
const connection = {
  host: 'localhost',
  port: 6379,
};

// ===== Queue & QueueEvents =====
const processingQueue = new Queue('processingQueue', { connection });
const processingQueueEvents = new QueueEvents('processingQueue', { connection });
processingQueue.clean(0, 'completed');
processingQueue.clean(0, 'failed');
processingQueue.clean(0, 'active');
processingQueue.clean(0, 'wait');
processingQueue.clean(0, 'delayed');
console.log('Queue cleaned');
processingQueueEvents.waitUntilReady().then(() => {
  console.log("QueueEvents ready for processingQueue");
});

// ===== Helper: Run Python Script =====
function runPython(script, args = []) {
  return new Promise((resolve, reject) => {
    let stdoutData = '';
    let stderrData = '';

    const pythonProcess = spawn('python', [path.join(__dirname, script), ...args]);

    pythonProcess.stdout.on('data', (data) => (stdoutData += data.toString()));
    pythonProcess.stderr.on('data', (data) => (stderrData += data.toString()));

    pythonProcess.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`Python script failed with code ${code}: ${stderrData}`));
      }
      try {
        resolve(JSON.parse(stdoutData));
      } catch (err) {
        reject(new Error(`Failed to parse Python output: ${err.message} | Output: ${stdoutData}`));
      }
    });
  });
}

// ===== Worker =====
const worker = new Worker(
  'processingQueue',
  async (job) => {
    console.log(`Processing job ${job.id} of type ${job.data.type}`);
    let result;

    switch (job.data.type) {
      case 'ask': {
        const { question, filePath, fileType } = job.data;
        if (fileType.mime.startsWith('image')) {
          result = await runPython('process_image.py', [filePath, question]);
        } else if (fileType.mime.startsWith('audio')) {
          result = await runPython('process_audio.py', [filePath]);
        } else if (fileType.mime.startsWith('video')) {
          const { audioFilePath } = await runPython('process_video.py', [filePath]);
          result = await runPython('process_audio.py', [audioFilePath]);
        } else {
          result = await runPython('process.py', [filePath, question]);
        }
        break;
      }
      case 'translate':
        result = await runPython('process_translation.py', [job.data.text, job.data.targetLanguage]);
        break;

      case 'summarize':
        result = await runPython('process_summarization.py', [job.data.text]);
        break;

      case 'embedding':
        result = await runPython('process_embedding.py', [job.data.text]);
        break;

      default:
        throw new Error(`Unknown job type: ${job.data.type}`);
    }

    // ===== Handle Embeddings =====
    const collection = client.db("visiolink_ai").collection("knowledge_objects");
    let textToEmbed = '';

    if (['text_qa', 'image_qa'].includes(result.type)) textToEmbed = result.answer;
    else if (result.type === 'audio_transcription') textToEmbed = result.transcription;
    else if (result.type === 'translation') textToEmbed = result.translated_text;
    else if (result.type === 'summarization') textToEmbed = result.summary_text;

    if (textToEmbed) {
      const embeddingJob = await processingQueue.add('embedding', { type: 'embedding', text: textToEmbed });
      const embeddingResult = await embeddingJob.waitUntilFinished(processingQueueEvents); // ✅ FIXED
      const unifiedObject = { ...result, embedding: embeddingResult.embedding };
      await collection.insertOne(unifiedObject);
    } else {
      await collection.insertOne(result);
    }

    return result;
  },
  { connection }
);

worker.on('completed', (job) => console.log(`Job ${job.id} completed successfully`));
worker.on('failed', (job, err) => console.error(`Job ${job?.id} failed with error: ${err.message}`));
worker.on('closing', (msg) => console.log(`Worker is closing: ${msg}`));

module.exports = { processingQueue };
