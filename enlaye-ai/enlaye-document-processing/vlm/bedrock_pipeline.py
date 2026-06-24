import logging

from docling.datamodel.pipeline_options import VlmPipelineOptions
from docling.pipeline.vlm_pipeline import VlmPipeline

from vlm.bedrock_vlm_model import BedrockApiVlmModel, BedrockVlmOptions

_log = logging.getLogger(__name__)


class BedrockVlmPipeline(VlmPipeline):
    bedrock_options: BedrockVlmOptions

    def __init__(self, pipeline_options: VlmPipelineOptions):
        if not isinstance(pipeline_options.vlm_options, BedrockVlmOptions):
            raise ValueError("pipeline_options must be a BedrockVlmOptions object")

        super().__init__(pipeline_options)
        self.bedrock_options = pipeline_options.vlm_options

        self.build_pipe = [
            BedrockApiVlmModel(
                enabled=True,
                enable_remote_services=self.pipeline_options.enable_remote_services,
                bedrock_options=self.bedrock_options,
            ),
        ]
