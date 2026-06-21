import json
from datetime import datetime, timezone
from typing import Any


def load_job_manifest(
    s3_client: Any, bucket: str, org_id: str, job_id: str
) -> dict[str, Any]:
    key = f"{org_id}/jobs/{job_id}/manifest.json"
    response = s3_client.get_object(Bucket=bucket, Key=key)
    return json.loads(response["Body"].read().decode("utf-8"))


def save_query_response(
    s3_client: Any,
    bucket: str,
    org_id: str,
    job_id: str,
    row_index: int,
    response: dict[str, Any],
) -> None:
    key = f"{org_id}/jobs/{job_id}/responses/row_{row_index}.json"
    data = {
        "topic": response["topic"],
        "query": response["query"],
        "companyPosition": response["companyPosition"],
        "mainAnalysis": response["mainAnalysis"],
        "companyAnalysis": response["companyAnalysis"],
        "contexts": [ctx.model_dump(mode="json") for ctx in response["contexts"]],
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    s3_client.put_object(
        Bucket=bucket, Key=key, Body=json.dumps(data), ContentType="application/json"
    )


def save_final_results(
    s3_client: Any,
    bucket: str,
    org_id: str,
    job_id: str,
    results: dict[str, Any],
) -> None:
    key = f"{org_id}/jobs/{job_id}/results.json"
    s3_client.put_object(
        Bucket=bucket, Key=key, Body=json.dumps(results), ContentType="application/json"
    )
