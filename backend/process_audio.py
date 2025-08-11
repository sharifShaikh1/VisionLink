import sys
import json
from transformers import pipeline
import torch

def process_audio(file_path):
    device = 0 if torch.cuda.is_available() else -1
    transcriber = pipeline("automatic-speech-recognition", model="openai/whisper-small", device=device)
    result = transcriber(file_path)
    
    output = {
        "type": "audio_transcription",
        "transcription": result['text'],
        "file_path": file_path
    }
    print(json.dumps(output))

if __name__ == "__main__":
    file_path = sys.argv[1]
    process_audio(file_path)