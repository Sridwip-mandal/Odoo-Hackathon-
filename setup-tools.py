# setup-tools.py
import os
import sys
import urllib.request
import zipfile
import subprocess
import time

TOOLS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '.tools'))

def download_file(url, dest_path, retries=5):
    print(f"Downloading {url} to {dest_path}...")
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(
                url, 
                headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
            )
            with urllib.request.urlopen(req, timeout=60) as response, open(dest_path, 'wb') as out_file:
                length = response.getheader('content-length')
                if length:
                    length = int(length)
                block_size = 1024 * 1024  # 1MB
                downloaded = 0
                while True:
                    buffer = response.read(block_size)
                    if not buffer:
                        break
                    downloaded += len(buffer)
                    out_file.write(buffer)
                    if length:
                        percent = int(downloaded * 100 / length)
                        print(f"Progress: {percent}% ({downloaded // (1024*1024)}MB / {length // (1024*1024)}MB)\r", end="")
                if length and downloaded < length:
                    raise Exception(f"Download truncated: got {downloaded} bytes, expected {length} bytes")
                print("\nDownload finished.")
                return True
        except Exception as e:
            print(f"\nAttempt {attempt} failed: {e}")
            if attempt < retries:
                time.sleep(5)
            else:
                raise e

def unzip_file(zip_path, dest_dir):
    print(f"Extracting {zip_path} to {dest_dir}...")
    os.makedirs(dest_dir, exist_ok=True)
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        # Get total files to print progress
        uncompress_size = sum((file.file_size for file in zip_ref.infolist()))
        extracted_size = 0
        for file in zip_ref.infolist():
            zip_ref.extract(file, dest_dir)
            extracted_size += file.file_size
            percent = int(extracted_size * 100 / uncompress_size)
            print(f"Extract progress: {percent}%\r", end="")
    print("\nExtraction complete.")

def main():
    os.makedirs(TOOLS_DIR, exist_ok=True)
    
    # 1. Node.js Setup
    node_zip = os.path.join(TOOLS_DIR, 'node.zip')
    node_exe = os.path.join(TOOLS_DIR, 'node-v20.12.2-win-x64', 'node.exe')
    
    if not os.path.exists(node_exe):
        node_url = "https://nodejs.org/dist/v20.12.2/node-v20.12.2-win-x64.zip"
        download_file(node_url, node_zip)
        unzip_file(node_zip, TOOLS_DIR)
        if os.path.exists(node_zip):
            os.remove(node_zip)
        print("Node.js set up successfully.")
    else:
        print("Node.js already set up.")

    # 2. PostgreSQL Setup
    pg_zip = os.path.join(TOOLS_DIR, 'postgresql.zip')
    pg_exe = os.path.join(TOOLS_DIR, 'pgsql', 'bin', 'postgres.exe')
    pg_data = os.path.join(TOOLS_DIR, 'pgdata')
    
    if not os.path.exists(pg_exe):
        pg_url = "https://get.enterprisedb.com/postgresql/postgresql-16.2-1-windows-x64-binaries.zip"
        download_file(pg_url, pg_zip)
        unzip_file(pg_zip, TOOLS_DIR)
        if os.path.exists(pg_zip):
            os.remove(pg_zip)
        print("PostgreSQL set up successfully.")
    else:
        print("PostgreSQL already set up.")

    # 3. Initialize Postgres Database
    if not os.path.exists(pg_data):
        print("Initializing PostgreSQL database cluster...")
        initdb = os.path.join(TOOLS_DIR, 'pgsql', 'bin', 'initdb.exe')
        # Run initdb
        cmd = [initdb, '-D', pg_data, '-U', 'postgres', '-A', 'trust']
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode == 0:
            print("PostgreSQL database initialized successfully.")
        else:
            print("Failed to initialize PostgreSQL:", res.stderr)
            sys.exit(1)
    else:
        print("PostgreSQL database already initialized.")

    # 4. Create load-env.ps1 script
    env_script = os.path.join(os.path.dirname(__file__), 'load-env.ps1')
    node_dir_path = os.path.join(TOOLS_DIR, 'node-v20.12.2-win-x64')
    pg_bin_path = os.path.join(TOOLS_DIR, 'pgsql', 'bin')
    
    ps_content = f"""$toolsDir = Join-Path $PSScriptRoot ".tools"
$nodePath = Join-Path $toolsDir "node-v20.12.2-win-x64"
$pgPath = Join-Path $toolsDir "pgsql\\bin"

$env:PATH = "$nodePath;$pgPath;" + $env:PATH
Write-Host "Environment configured with local Node.js and PostgreSQL."
"""
    with open(env_script, 'w') as f:
        f.write(ps_content)
    print("Created environment loader: load-env.ps1")
    print("Setup completed successfully!")

if __name__ == '__main__':
    main()
