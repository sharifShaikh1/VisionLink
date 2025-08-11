import sys
import subprocess

def process_video(file_path):
    try:
        # Check if ffmpeg is installed
        subprocess.run(["ffmpeg", "-version"], check=True, capture_output=True)
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("Error: ffmpeg is not installed. Please install it to process video files.")
        return

    output_path = file_path + ".wav"
    command = ["ffmpeg", "-i", file_path, "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", output_path]
    subprocess.run(command, check=True)
    print(output_path)

if __name__ == "__main__":
    file_path = sys.argv[1]
    process_video(file_path)
