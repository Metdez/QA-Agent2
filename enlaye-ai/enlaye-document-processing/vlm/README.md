# Custom Bedrock VLM Models

This module provides custom VLM (Vision-Language Model) implementations for AWS Bedrock using the native boto3 API that integrate seamlessly with Docling's document processing pipeline.

## Architecture

The implementation follows a clean inheritance pattern with minimal code duplication:

- **`BedrockApiVlmModel`**: Extends `ApiVlmModel` from Docling, only overriding the `process_images()` method to use native Bedrock boto3 API instead of OpenAI APIs
- **`BedrockVlmPipeline`**: Extends `VlmPipeline` to use our custom Bedrock model
- **`bedrock_api_request.py`**: Contains the low-level Bedrock API request functions

## Features

- Uses native AWS Bedrock API via `boto3` (`invoke_model()`)
- Requires AWS credentials configured (e.g., via `~/.aws/credentials`)
- Supports multiple Bedrock models with native request formats
- Full thread-based concurrency support inherited from parent class
- Automatic image preprocessing and batching

### Supported Models

Currently implemented:

- **Claude models**: `anthropic.claude-3-*` (via Anthropic Messages API format)
- **Llama models**: `meta.llama*` (via Llama-specific format)

Additional models can be added by extending the `bedrock_image_request()` function.

## Usage

### Basic Usage

```python
from pathlib import Path
from utils.docling import convert_document_bedrock

# Convert using native Bedrock API
document = convert_document_bedrock(Path("document.pdf"))
```

### Advanced Usage

```python
from pathlib import Path
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import VlmPipelineOptions
from docling.datamodel.pipeline_options_vlm_model import ApiVlmOptions, ResponseFormat
from docling.document_converter import DocumentConverter, PdfFormatOption

from vlm import BedrockVlmOptions, create_bedrock_pipeline_cls

bedrock_options = BedrockVlmOptions(
    model_id="anthropic.claude-3-sonnet-20240229-v1:0",
    region_name="us-east-1",
    temperature=0.0,
    max_tokens=4096,
    concurrency=5,
)

pipeline_options = VlmPipelineOptions(
    vlm_options=ApiVlmOptions(
        url="https://dummy.url",
        prompt="",
        response_format=ResponseFormat.MARKDOWN,
    ),
    enable_remote_services=True,
    force_backend_text=True,
)

converter = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(
            pipeline_cls=create_bedrock_pipeline_cls(bedrock_options),
            pipeline_options=pipeline_options,
        )
    }
)

document = converter.convert(Path("document.pdf")).document
```

## Configuration

### BedrockVlmOptions Parameters

- **`model_id`**: Bedrock model ID (e.g., `"anthropic.claude-3-sonnet-20240229-v1:0"`)
- **`region_name`**: AWS region name (default: `"us-east-1"`)
- **`temperature`**: Model temperature (0.0-1.0, default: 0.0)
- **`max_tokens`**: Maximum tokens to generate (default: 4096)
- **`timeout`**: Request timeout in seconds (default: 90)
- **`concurrency`**: Number of concurrent requests (default: 5)
- **`scale`**: Image scaling factor (default: 1.0)
- **`max_size`**: Maximum image dimension (default: 2048)
- **`prompt`**: Default prompt for VLM (customizable per request)
