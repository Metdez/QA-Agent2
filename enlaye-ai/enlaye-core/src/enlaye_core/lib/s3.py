from uuid import UUID


def get_file_key(file_id: UUID) -> str:
    return str(file_id)
