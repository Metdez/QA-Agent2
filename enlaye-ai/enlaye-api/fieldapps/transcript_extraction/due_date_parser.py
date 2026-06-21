# due_date_parser.py

from datetime import datetime

import parsedatetime
import pytz


def extract_due_datetime(text: str, recording_datetime, timezone="US/Eastern"):
    cal = parsedatetime.Calendar()
    time_struct, parse_status = cal.parse(
        text, sourceTime=recording_datetime.timetuple()
    )

    if parse_status == 0:
        return None

    dt = datetime(*time_struct[:6])
    tz = pytz.timezone(timezone)
    dt = tz.localize(dt)

    return dt.isoformat()
