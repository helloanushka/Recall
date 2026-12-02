import psycopg

from db_config import ENV_PATH, get_db_settings, get_sslmode

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}


def is_local(host):
    return (host or "").strip().lower() in LOCAL_HOSTS


def mask_host(host):
    if is_local(host):
        return host

    if len(host) <= 12:
        return "*" * len(host)

    return host[:6] + "..." + host[-14:]


def redact(message, password):
    if password:
        message = message.replace(password, "[REDACTED]")
    return message


def main():
    settings = get_db_settings()
    sslmode = get_sslmode()
    local = is_local(settings["host"])

    print("env file:", ENV_PATH)
    print("env file exists:", ENV_PATH.exists())
    print("host:", mask_host(settings["host"]), "(LOCAL)" if local else "(REMOTE)")
    print("database:", settings["dbname"])
    print("user:", settings["user"])
    print("sslmode:", sslmode)

    if local:
        print("NOTE: DB_HOST points to the local PostgreSQL server, not Neon.")

    try:
        with psycopg.connect(
            **settings,
            sslmode=sslmode,
            connect_timeout=15,
        ) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT current_database(), current_user, version()"
                )
                database, user, version = cursor.fetchone()

        print("connection: SUCCESS")
        print("current_database():", database)
        print("current_user:", user)
        print("version:", version.split(",")[0])

        if local:
            print("RESULT: connected to the LOCAL database; Neon was not tested.")
        else:
            print("RESULT: connected to the REMOTE database configured in backend/.env.")

    except Exception as error:
        print("connection: FAILED")
        print("error type:", type(error).__name__)
        print("error:", redact(str(error), settings.get("password")))


if __name__ == "__main__":
    main()
