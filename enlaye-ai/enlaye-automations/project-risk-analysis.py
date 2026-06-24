#!/usr/bin/env python3

import asyncio
import logging
import sys
from uuid import UUID

from config import AutomationConfig, AWSServices
from enlaye_core.analytics.posthog import job_metrics
from enlaye_core.db import AsyncSessionLocal
from enlaye_core.rag import FileInput
from pipeline import run_all
from storage import load_job_manifest, save_final_results, save_query_response

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)


def run_automation(config: AutomationConfig) -> bool:
    job_id = config.job_id
    org_id = config.org_id
    bucket = config.automations_bucket

    aws = AWSServices(config)

    try:
        logger.info(f"Starting automation job {job_id} for org {org_id}")

        job_data = load_job_manifest(aws.s3, bucket, org_id, job_id)
        language = job_data.get("language", "en")
        is_advanced = job_data.get("automationData", {}).get("isAdvanced", False)
        rows = job_data.get("automationData", {}).get("rows", [])

        if len(rows) == 0:
            raise ValueError("Empty automation")

        selected_files: list[FileInput] = [
            FileInput(file_id=UUID(f["file_id"]), file_name=f["file_name"])
            for f in job_data["selectedFiles"]
        ]

        if len(selected_files) == 0:
            raise ValueError("No files selected")

        logger.info(f"Job {job_id}: {len(rows)} rows, {len(selected_files)} files")

        org_name = job_data.get("metrics", {}).get("orgName")
        with job_metrics(
            org_name=org_name,
            feature="automations",
        ):
            all_responses, topic_syntheses = asyncio.run(
                run_all(
                    rows,
                    selected_files,
                    AsyncSessionLocal,
                    language,
                    is_advanced,
                )
            )

        for response in all_responses:
            save_query_response(
                aws.s3, bucket, org_id, job_id, response["rowIndex"], response
            )

        save_final_results(
            aws.s3,
            bucket,
            org_id,
            job_id,
            {"topicSyntheses": topic_syntheses},
        )

        logger.info("Job completed successfully!")
        return True

    except Exception as error:
        logger.error(f"/!\ Error in automation: {error}", exc_info=True)
        return False


def main() -> None:
    logger.info("=== Automation Runner Starting ===")
    config = AutomationConfig.from_cli_and_env()

    success = run_automation(config)

    logger.info("=== Automation Terminated ===")
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
