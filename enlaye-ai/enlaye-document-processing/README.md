# Document Processing

## MacOS

```bash
brew install tesseract tesseract-lang
export TESSDATA_PREFIX=/opt/homebrew/share/tessdata/
uv run python main.py <path or s3 path>
```

## Docker

### Running the Container

```bash
docker compose run --rm converter s3://someBucket/someFile.pdf
```

You might want to add `--build` to rebuild if you make source code changes.

### Interactive mode

You can also run it into a shell, and mount the current project directory.

```bash
docker compose run --rm -v .:/app --entrypoint /bin/bash converter
```

And inside:
```
python main.py Document.pdf
```

---

### 📁 Output Files

The script outputs files in S3 buckets if the input was from a bucket named `*-pdfs`.
