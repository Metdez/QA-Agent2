from datetime import datetime


# Get current date and time
def get_current_date_time():
    now = datetime.now()
    return now.strftime("%d %b %Y %H:%M:%S")
