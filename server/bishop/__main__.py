"""Set-up commands: python -m bishop migrate | new-key | grant <database role> | add-manager <username> <name> | import-users <file.json>
To try the language model behind the assistant: python -m bishop try-assistant [en | id | words in the question]"""
import json
import sys
from pathlib import Path

import psycopg

from .services import BROWSER, CATEGORY, ENGINE, PERMISSIONS
from .settings import Settings

FIRST_ROLES = [
    ("Super administrator", "Every service, plus people, roles, switches and documentation", list(ENGINE), list(PERMISSIONS)),
    ("Administrator", "Every service, plus access requests and the log", list(ENGINE), ["review-requests", "view-activity"]),
    ("User", "File tools only", [], []),
]


def connect():
    return psycopg.connect(Settings().database_url, options="-c search_path=bishop")


def write_role(conn, name: str, description: str, services: list[str], permissions: list[str]) -> int:
    unknown = {*services} - ENGINE.keys() | {*permissions} - {*PERMISSIONS}
    if unknown:
        raise SystemExit(f"Role {name!r} uses names Bishop doesn't know: {', '.join(sorted(unknown))}")
    role = conn.execute("INSERT INTO roles (name, description) VALUES (%s, %s) ON CONFLICT (lower(name)) DO UPDATE SET description = EXCLUDED.description RETURNING id", [name, description]).fetchone()[0]
    conn.execute("DELETE FROM role_services WHERE role_id = %s", [role])
    conn.execute("DELETE FROM role_permissions WHERE role_id = %s", [role])
    conn.execute("INSERT INTO role_services SELECT %s, unnest(%s::text[])", [role, services])
    conn.execute("INSERT INTO role_permissions SELECT %s, unnest(%s::text[])", [role, permissions])
    return role


def migrate():
    """Creates what's missing. Safe to run at every deploy."""
    with connect() as conn:
        if conn.info.parameter_status("server_encoding") != "UTF8":  # Otherwise text can come back as bytes, and every account looks turned off.
            raise SystemExit("Bishop needs a database that stores text as UTF8. Create one with ENCODING 'UTF8' TEMPLATE template0.")
        conn.execute(Path(__file__).with_name("schema.sql").read_text())
        for service, category in CATEGORY.items():
            conn.execute("INSERT INTO services (id, category, runs_in) VALUES (%s, %s, %s) ON CONFLICT (id) DO UPDATE SET category = EXCLUDED.category, runs_in = EXCLUDED.runs_in", [service, category, "browser" if service in BROWSER else "engine"])
        if not conn.execute("SELECT 1 FROM roles LIMIT 1").fetchone():
            for role in FIRST_ROLES:
                write_role(conn, *role)
    print("The bishop schema is up to date.")


def grant(role: str):
    """Lets the account the server runs as read and write, but never change the log or the tables themselves."""
    from psycopg import sql
    with connect() as conn:
        for text in ("GRANT USAGE ON SCHEMA bishop TO {}", "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA bishop TO {}", "REVOKE UPDATE, DELETE ON bishop.activity_log FROM {}"):
            conn.execute(sql.SQL(text).format(sql.Identifier(role)))
    print(f"{role} can now run the server.")


def add_manager(username: str, name: str):
    """Gives someone the Super administrator role, so there is a first person who can add the others."""
    with connect() as conn:
        user = conn.execute("INSERT INTO users (username, display_name) VALUES (%s, %s) ON CONFLICT (lower(username)) DO UPDATE SET status = 'active' RETURNING id", [username, name]).fetchone()[0]
        role = write_role(conn, *FIRST_ROLES[0])
        conn.execute("INSERT INTO user_roles VALUES (%s, %s) ON CONFLICT DO NOTHING", [user, role])
    print(f"{username} can now manage users.")


def import_users(path: str):
    """Loads people and roles exported from the old system. Running it again updates them and adds nobody twice."""
    data = json.loads(Path(path).read_text())
    with connect() as conn:
        roles = {r["name"].lower(): write_role(conn, r["name"], r.get("description", ""), r.get("services", []), r.get("permissions", [])) for r in data["roles"]}
        for u in data["users"]:
            missing = [r for r in u["roles"] if r.lower() not in roles]
            if missing:
                raise SystemExit(f"{u['username']} has roles that aren't in the file: {', '.join(missing)}")
            user = conn.execute("""INSERT INTO users (username, display_name, created_at, last_sign_in_at) VALUES (%s, %s, COALESCE(%s::timestamptz, now()), %s::timestamptz)
                                   ON CONFLICT (lower(username)) DO UPDATE SET display_name = EXCLUDED.display_name RETURNING id""", [u["username"], u.get("displayName") or u["username"], u.get("createdAt"), u.get("lastSignInAt")]).fetchone()[0]
            for r in u["roles"]:
                conn.execute("INSERT INTO user_roles VALUES (%s, %s) ON CONFLICT DO NOTHING", [user, roles[r.lower()]])
        for service in data.get("switchedOff", []):
            if not conn.execute("UPDATE services SET enabled = false WHERE id = %s RETURNING id", [service]).fetchone():
                raise SystemExit(f"Bishop has no service called {service!r}")
        if not conn.execute("SELECT 1 FROM users u JOIN user_roles x ON x.user_id = u.id JOIN role_permissions p USING (role_id) WHERE u.status = 'active' AND p.permission = 'manage-users' LIMIT 1").fetchone():
            print("Nobody can manage users yet. Run: python -m bishop add-manager <username> <name>")
    print(f"Imported {len(data['users'])} people and {len(roles)} roles.")


def new_key():
    from cryptography.fernet import Fernet
    print(Fernet.generate_key().decode())


def try_assistant(only: str = ""):
    """Puts a list of real questions to the language model, and says which ones it got right."""
    import asyncio
    from .tryout import run
    if not asyncio.run(run(only)):
        raise SystemExit(1)


if __name__ == "__main__":
    commands = {"migrate": (migrate, 0), "new-key": (new_key, 0), "grant": (grant, 1), "add-manager": (add_manager, 2), "import-users": (import_users, 1), "try-assistant": (try_assistant, 0)}
    name, *args = sys.argv[1:] or [""]
    if name not in commands or commands[name][1] != len(args) and not (name == "try-assistant" and len(args) == 1):
        raise SystemExit(__doc__)
    commands[name][0](*args)
