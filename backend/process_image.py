import sys
import json
from transformers import ViltProcessor, ViltForQuestionAnswering
from PIL import Image
import torch

def process_image(image_path, question):
    image = Image.open(image_path).convert("RGB")

    processor = ViltProcessor.from_pretrained("dandelin/vilt-b32-finetuned-vqa")
    model = ViltForQuestionAnswering.from_pretrained("dandelin/vilt-b32-finetuned-vqa")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    model.to(device)

    # prepare inputs
    encoding = processor(image, question, return_tensors="pt").to(device)

    # forward pass
    outputs = model(**encoding)
    logits = outputs.logits
    idx = logits.argmax(-1).item()
    answer = model.config.id2label[idx]

    output = {
        "type": "image_qa",
        "question": question,
        "answer": answer,
        "file_path": image_path
    }
    print(json.dumps(output))

if __name__ == "__main__":
    image_path = sys.argv[1]
    question = sys.argv[2]
    process_image(image_path, question)