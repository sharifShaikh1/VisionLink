import sys
import json
from transformers import pipeline
import torch

def process_summarization(text):
    device = 0 if torch.cuda.is_available() else -1
    summarizer = pipeline("summarization", model="facebook/bart-large-cnn", device=device)
    result = summarizer(text, max_length=150, min_length=30, do_sample=False)
    
    output = {
        "type": "summarization",
        "original_text": text,
        "summary_text": result[0]['summary_text']
    }
    print(json.dumps(output))

if __name__ == "__main__":
    text = sys.argv[1]
    process_summarization(text)