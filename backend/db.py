import os
import oracledb
from contextlib import contextmanager
from dotenv import load_dotenv

load_dotenv()

DSN = os.getenv("DB_DSN")
USER = os.getenv("DB_USER")
PASSWORD = os.getenv("DB_PASSWORD")


@contextmanager
def get_connection():
    if not all([DSN, USER, PASSWORD]):
        raise RuntimeError("Database environment variables are missing")

    connection = oracledb.connect(
        user=USER,
        password=PASSWORD,
        dsn=DSN
    )

    try:
        yield connection
    finally:
        connection.close()