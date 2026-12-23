import os
import oracledb
from dotenv import load_dotenv

load_dotenv()

try:
    connection = oracledb.connect(
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        dsn=os.getenv("DB_DSN")
    )

    print("Python-Oracle connection successful!")

    cursor = connection.cursor()
    cursor.execute("SELECT COUNT(*) FROM USER_BASE")
    print("Users in database:", cursor.fetchone()[0])

    cursor.close()
    connection.close()

except Exception as e:
    print("Connection failed:", e)