import sys
import json
from transformers import pipeline
from docx import Document

def get_docx_text(file_path):
    document = Document(file_path)
    full_text = []
    for paragraph in document.paragraphs:
        full_text.append(paragraph.text)
    return '\n'.join(full_text)

def process_text(file_path, question):
    qa_pipeline = pipeline("question-answering", model="deepset/roberta-base-squad2")
    
    if file_path.endswith('.docx'):
        context = get_docx_text(file_path)
    else:
        with open(file_path, 'r') as f:
            context = f.read()

    result = qa_pipeline(question=question, context=context)
    
    output = {
        "type": "text_qa",
        "question": question,
        "answer": result['answer'],
        "file_path": file_path
    }
    print(json.dumps(output))

if __name__ == "__main__":
    file_path = sys.argv[1]
    question = sys.argv[2]
    process_text(file_path, question)