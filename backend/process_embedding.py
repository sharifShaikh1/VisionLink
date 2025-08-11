import sys
import json
from sentence_transformers import SentenceTransformer

def process_embedding(text):
    model = SentenceTransformer('all-MiniLM-L6-v2')
    embedding = model.encode(text).tolist()
    
    output = {
        "type": "semantic_embedding",
        "text": text,
        "embedding": embedding
    }
    print(json.dumps(output))

if __name__ == "__main__":
    text = sys.argv[1]
    process_embedding(text)
