import base64
import json
import logging
from io import BytesIO
from typing import Optional, Tuple

from docling.datamodel.base_models import VlmStopReason
from enlaye_core.bedrock import bedrock_runtime_client
from PIL import Image

_log = logging.getLogger(__name__)


def bedrock_image_request(
    image: Image.Image,
    prompt: str,
    model_id: str,
    region_name: str | None = None,
    **params,
) -> Tuple[str, Optional[int], VlmStopReason]:
    try:
        bedrock_runtime = bedrock_runtime_client(region_name)

        # Convert image to base64
        img_io = BytesIO()
        image = image.copy()
        image = image.convert("RGB")

        try:
            image.save(img_io, "PNG")
        except Exception as e:
            _log.error(f"Error saving image: {e}")
            return "", 0, VlmStopReason.UNSPECIFIED

        image_base64 = base64.b64encode(img_io.getvalue()).decode("utf-8")

        # Format request based on model type
        if "anthropic.claude" in model_id:
            # Claude format (Anthropic Messages API)
            body = {
                "anthropic_version": "bedrock-2023-05-31",
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "image",
                                "source": {
                                    "type": "base64",
                                    "media_type": "image/png",
                                    "data": image_base64,
                                },
                            },
                            {
                                "type": "text",
                                "text": prompt,
                            },
                        ],
                    }
                ],
                "max_tokens": params.get("max_tokens", 4096),
                "temperature": params.get("temperature", 0.0),
            }

            # Make the request
            response = bedrock_runtime.invoke_model(
                modelId=model_id,
                body=json.dumps(body),
            )

            # Parse response
            response_body = json.loads(response["body"].read())
            generated_text = response_body["content"][0]["text"].strip()

            # Extract token usage
            usage = response_body.get("usage", {})
            num_tokens = usage.get("input_tokens", 0) + usage.get("output_tokens", 0)

            # Determine stop reason
            stop_reason_str = response_body.get("stop_reason", "end_turn")
            stop_reason = (
                VlmStopReason.LENGTH
                if stop_reason_str == "max_tokens"
                else VlmStopReason.END_OF_SEQUENCE
            )

            return generated_text, num_tokens, stop_reason

        elif "meta.llama" in model_id:
            # Llama 4 Maverick format - requires image token in prompt
            prompt_with_image = f"<|image|>{prompt}"

            body = {
                "prompt": prompt_with_image,
                "images": [image_base64],
                "max_gen_len": params.get("max_tokens", 512),
                "temperature": params.get("temperature", 0.0),
            }

            response = bedrock_runtime.invoke_model(
                modelId=model_id,
                body=json.dumps(body),
            )

            response_body = json.loads(response["body"].read())
            generated_text = response_body.get("generation", "").strip()
            num_tokens = response_body.get("prompt_token_count", 0) + response_body.get(
                "generation_token_count", 0
            )

            stop_reason = (
                VlmStopReason.LENGTH
                if response_body.get("stop_reason") == "length"
                else VlmStopReason.END_OF_SEQUENCE
            )

            return generated_text, num_tokens, stop_reason

        else:
            raise ValueError(
                f"Unsupported model_id: {model_id}. "
                "Supported prefixes: 'anthropic.claude', 'meta.llama'"
            )

    except Exception as e:
        _log.error(f"Error calling Bedrock API: {e}")
        return "", 0, VlmStopReason.UNSPECIFIED
