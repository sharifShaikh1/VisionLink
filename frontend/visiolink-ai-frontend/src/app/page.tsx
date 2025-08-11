'use client';

import { useState, useCallback, useRef } from 'react';
import axios from 'axios';

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [fileType, setFileType] = useState<any>(null);
  const [textToProcess, setTextToProcess] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('fr');
  const [processedText, setProcessedText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setFile(acceptedFiles[0]);
  }, []);

  const handleUpload = async () => {
    if (!file) {
      setMessage('Please select a file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post('http://localhost:3001/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setMessage(response.data.message);
      setUploadedFile(response.data.file);
      setFileType(response.data.fileType);
    } catch (error) {
      setMessage('Error uploading file.');
      console.error(error);
    }
  };

  const handleAsk = async () => {
    if (!question) {
      setMessage('Please enter a question.');
      return;
    }
    if (!uploadedFile) {
      setMessage('Please upload a file first.');
      return;
    }

    setMessage('Processing your question...');
    setAnswer('');

    try {
      const response = await axios.post('http://localhost:3001/ask', {
        question,
        filePath: uploadedFile.path,
        fileType,
      });
      const jobId = response.data.jobId;
      
      // Poll for job status
      const pollJob = async () => {
        const jobResponse = await axios.get(`http://localhost:3001/job/${jobId}`);
        const { status, result, failedReason } = jobResponse.data;

        if (status === 'completed') {
          // Access the type from the result object itself
          if (result.type === 'text_qa' || result.type === 'image_qa' || result.type === 'audio_transcription') {
            setAnswer(result.answer || result.transcription);
            setMessage('Question processed successfully.');
          }  else if (result.type === 'summarization') {
            setProcessedText(result.summary_text);
            setMessage('Summarization completed.');
          }
        } else if (status === 'failed') {
          setMessage(`Job failed: ${failedReason}`);
        } else {
          setTimeout(pollJob, 1000); // Poll every 1 second
        }
      };
      pollJob();

    } catch (error) {
      setMessage('Error asking question.');
      console.error(error);
    }
  };

  const handleTranslate = async () => {
    if (!textToProcess) {
      setMessage('Please enter text to translate.');
      return;
    }

    setMessage('Translating...');
    setProcessedText('');

    try {
      const response = await axios.post('http://localhost:3001/translate', {
        text: textToProcess,
        targetLanguage,
      });
      const jobId = response.data.jobId;

      // Poll for job status
      const pollJob = async () => {
        const jobResponse = await axios.get(`http://localhost:3001/job/${jobId}`);
        const { status, result, failedReason } = jobResponse.data;

        if (status === 'completed') {
          setProcessedText(result.translated_text);
          setMessage('Translation completed.');
        } else if (status === 'failed') {
          setMessage(`Job failed: ${failedReason}`);
        } else {
          setTimeout(pollJob, 1000); // Poll every 1 second
        }
      };
      pollJob();

    } catch (error) {
      setMessage('Error translating text.');
      console.error(error);
    }
  };

  const handleSummarize = async () => {
    if (!textToProcess) {
      setMessage('Please enter text to summarize.');
      return;
    }

    setMessage('Summarizing...');
    setProcessedText('');

    try {
      const response = await axios.post('http://localhost:3001/summarize', {
        text: textToProcess,
      });
      const jobId = response.data.jobId;

      // Poll for job status
      const pollJob = async () => {
        const jobResponse = await axios.get(`http://localhost:3001/job/${jobId}`);
        const { status, result, failedReason } = jobResponse.data;

        if (status === 'completed') {
          setProcessedText(result.summary_text);
          setMessage('Summarization completed.');
        } else if (status === 'failed') {
          setMessage(`Job failed: ${failedReason}`);
        } else {
          setTimeout(pollJob, 1000); // Poll every 1 second
        }
      };
      pollJob();

    } catch (error) {
      setMessage('Error summarizing text.');
      console.error(error);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery) {
      setMessage('Please enter a search query.');
      return;
    }

    try {
      const response = await axios.post('http://localhost:3001/search', {
        query: searchQuery,
      });
      setSearchResults(response.data.results);
    } catch (error) {
      setMessage('Error performing search.');
      console.error(error);
    }
  };

 

  return (
    <div className="font-sans grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20">
      <main className="flex flex-col gap-[32px] row-start-2 items-center sm:items-start">
        <h1 className="text-4xl font-bold">VisioLink AI</h1>
        <p className="text-lg">Upload your files to get insights.</p>

        {/* Upload Section */}
        <div className="flex flex-col gap-4 items-center">
          <div
            className="w-full h-64 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center text-center cursor-pointer"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onDrop(Array.from(e.dataTransfer.files));
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
              accept=".pdf,.docx,.jpg,.mp3,.mp4"
            />
            <p>{file ? file.name : 'Drag & drop a file here, or click to select a file'}</p>
          </div>

          <button
            onClick={handleUpload}
            className="rounded-full bg-blue-500 text-white px-6 py-2"
          >
            Upload
          </button>
          {message && <p>{message}</p>}
        </div>

        {/* Ask Section */}
        {uploadedFile && (
          <div className="flex flex-col gap-4 items-center">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about the file"
              className="border-2 border-gray-300 rounded-lg p-2 w-full"
            />
            <button
              onClick={handleAsk}
              className="rounded-full bg-green-500 text-white px-6 py-2"
            >
              Ask
            </button>
            {answer && (
              <div className="mt-4 p-4 bg-gray-100 rounded-lg">
                <h3 className="font-bold">Answer:</h3>
                <p>{answer}</p>
              </div>
            )}
          </div>
        )}

        {/* Translate & Summarize */}
        <div className="flex flex-col gap-4 items-center w-full">
          <textarea
            value={textToProcess}
            onChange={(e) => setTextToProcess(e.target.value)}
            placeholder="Enter text to translate or summarize"
            className="border-2 border-gray-300 rounded-lg p-2 w-full h-32"
          />
          <div className="flex gap-4 items-center">
            <select
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
              className="border-2 border-gray-300 rounded-lg p-2"
            >
              <option value="fr">French</option>
              <option value="es">Spanish</option>
              <option value="de">German</option>
            </select>
            <button
              onClick={handleTranslate}
              className="rounded-full bg-purple-500 text-white px-6 py-2"
            >
              Translate
            </button>
            <button
              onClick={handleSummarize}
              className="rounded-full bg-orange-500 text-white px-6 py-2"
            >
              Summarize
            </button>
          </div>
          {processedText && (
            <div className="mt-4 p-4 bg-gray-100 rounded-lg w-full">
              <h3 className="font-bold">Result:</h3>
              <p className="text-gray-800">{processedText}</p>
            </div>
          )}
        </div>

        {/* Search */}
        <div className="flex flex-col gap-4 items-center w-full">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for insights..."
            className="border-2 border-gray-300 rounded-lg p-2 w-full"
          />
          <button
            onClick={handleSearch}
            className="rounded-full bg-blue-500 text-white px-6 py-2"
          >
            Search
          </button>
          {searchResults.length > 0 && (
            <div className="mt-4 p-4 bg-gray-100 rounded-lg w-full">
              <h3 className="font-bold">Search Results:</h3>
              {searchResults.map((result, index) => (
                <div key={index} className="mb-2 p-2 border-b border-gray-200">
                  <p><strong>Type:</strong> {result.type}</p>
                  {result.question && <p><strong>Question:</strong> {result.question}</p>}
                  {result.answer && <p><strong>Answer:</strong> {result.answer}</p>}
                  {result.transcription && <p><strong>Transcription:</strong> {result.transcription}</p>}
                  {result.summary_text && <p><strong>Summary:</strong> {result.summary_text}</p>}
                  {result.translated_text && <p><strong>Translation:</strong> {result.translated_text}</p>}
                  {result.file_path && <p><strong>File:</strong> {result.file_path}</p>}
                  <p><strong>Similarity:</strong> {result.similarity.toFixed(4)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
