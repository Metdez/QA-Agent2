import logging
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from typing import Union

import numpy as np
from docling.datamodel.base_models import VlmPrediction
from docling.datamodel.pipeline_options_vlm_model import ApiVlmOptions, ResponseFormat
from docling.models.vlm_pipeline_models.api_vlm_model import ApiVlmModel
from PIL import Image
from pydantic import Field

from vlm.bedrock_api_request import bedrock_image_request

_log = logging.getLogger(__name__)


class BedrockVlmOptions(ApiVlmOptions):
    """Configuration options for Bedrock VLM models using native boto3 API."""

    model_id: str = Field(default="anthropic.claude-3-sonnet-20240229-v1:0")
    region_name: str | None = Field(default=None)
    temperature: float = Field(default=0.0, ge=0.0, le=1.0)
    max_tokens: int = Field(default=4096, gt=0)
    timeout: float = Field(default=90, gt=0)
    concurrency: int = Field(default=5, gt=0)
    scale: float = Field(default=1.0, gt=0)
    max_size: int | None = Field(default=2048, gt=0)
    prompt: str = Field(default="Describe this document page in detail.")


class BedrockApiVlmModel(ApiVlmModel):
    """
    VLM model that uses native AWS Bedrock API (boto3) instead of OpenAI API.

    This class inherits from ApiVlmModel and only overrides the process_images
    method to use Bedrock API calls. All other functionality (batching, concurrency,
    image processing) is inherited from the parent class.
    """

    def __init__(
        self,
        enabled: bool,
        enable_remote_services: bool,
        bedrock_options: BedrockVlmOptions,
    ):
        self.bedrock_options = bedrock_options

        api_options = ApiVlmOptions(
            url="https://bedrock.aws.com",
            params={
                "model": bedrock_options.model_id,
                "temperature": bedrock_options.temperature,
                "max_tokens": bedrock_options.max_tokens,
            },
            headers={},
            prompt=bedrock_options.prompt,
            timeout=bedrock_options.timeout,
            scale=bedrock_options.scale,
            max_size=bedrock_options.max_size,
            response_format=ResponseFormat.MARKDOWN,
        )
        api_options.concurrency = bedrock_options.concurrency

        super().__init__(
            enabled=enabled,
            enable_remote_services=enable_remote_services,
            vlm_options=api_options,
        )

    def process_images(
        self,
        image_batch: Iterable[Union[Image.Image, np.ndarray]],
        prompt: Union[str, list[str]],
    ) -> Iterable[VlmPrediction]:
        """
        Process raw images using Bedrock API.

        This method overrides the parent class to use Bedrock API instead of OpenAI API.
        All image preprocessing and batching logic is reused from the parent class's __call__ method.

        Args:
            image_batch: Iterable of PIL Images or numpy arrays
            prompt: Either a single prompt string or a list of prompts (one per image)

        Returns:
            Iterable of VlmPrediction objects
        """
        images = list(image_batch)

        if isinstance(prompt, str):
            prompts = [prompt] * len(images)
        elif isinstance(prompt, list):
            if len(prompt) != len(images):
                raise ValueError(
                    f"Prompt list length ({len(prompt)}) must match image count ({len(images)})"
                )
            prompts = prompt
        else:
            raise TypeError(f"prompt must be str or list[str], got {type(prompt)}")

        def _process_single_image(image_prompt_pair):
            image, prompt_text = image_prompt_pair

            if isinstance(image, np.ndarray):
                if image.ndim == 3 and image.shape[2] in [3, 4]:
                    image = Image.fromarray(image.astype(np.uint8))
                elif image.ndim == 2:
                    image = Image.fromarray(image.astype(np.uint8), mode="L")
                else:
                    raise ValueError(f"Unsupported numpy array shape: {image.shape}")

            if image.mode != "RGB":
                image = image.convert("RGB")

            page_tags, num_tokens, stop_reason = bedrock_image_request(
                image=image,
                prompt=prompt_text,
                model_id=self.bedrock_options.model_id,
                region_name=self.bedrock_options.region_name,
                temperature=self.bedrock_options.temperature,
                max_tokens=self.bedrock_options.max_tokens,
            )

            page_tags = self.vlm_options.decode_response(page_tags)
            input_prompt = prompt_text if self.vlm_options.track_input_prompt else None

            return VlmPrediction(
                text=page_tags,
                num_tokens=num_tokens,
                stop_reason=stop_reason,
                input_prompt=input_prompt,
            )

        with ThreadPoolExecutor(max_workers=self.concurrency) as executor:
            yield from executor.map(_process_single_image, zip(images, prompts))
