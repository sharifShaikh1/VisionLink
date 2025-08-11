import sys
import json
from transformers import pipeline
import torch

def process_translation(text, target_language):
    device = 0 if torch.cuda.is_available() else -1
    translator = pipeline("translation", model=f"Helsinki-NLP/opus-mt-en-{target_language}", device=device)
    result = translator(text)
    
    output = {
        "type": "translation",
        "original_text": text,
        "translated_text": result[0]['translation_text'],
        "target_language": target_language
    }
    print(json.dumps(output))

if __name__ == "__main__":
    text = sys.argv[1]
    target_language = sys.argv[2]
    process_translation(text, target_language)