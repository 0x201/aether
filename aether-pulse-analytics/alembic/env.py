from logging.config import fileConfig

from sqlalchemy import URL, create_engine, pool

from alembic import context
from src.core.config import AppConfig

# Import the database models for autogenerate support
from src.infrastructure.persistence.models.base import Base
from src.infrastructure.persistence.models.capture_job import (
    CaptureJobModel,  # noqa: F401
)
from src.infrastructure.persistence.models.danmaku import DanmakuModel  # noqa: F401
from src.infrastructure.persistence.models.danmaku_analysis import (  # noqa: F401
    DanmakuAnalysisModel,
)
from src.infrastructure.persistence.models.room import RoomModel  # noqa: F401

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# Interpret the config file for Python logging.
# This line sets up loggers basically.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# add your model's MetaData object here
# for 'autogenerate' support
target_metadata = Base.metadata

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def make_database_url() -> URL:
    database = AppConfig().databases.postgres
    return URL.create(
        drivername="postgresql+psycopg",
        username=database.username,
        password=database.password,
        host=database.host,
        port=database.port,
        database=database.database,
    )


def make_connect_args() -> dict[str, str]:
    schema = AppConfig().databases.postgres.dbschema
    if schema is None:
        return {}
    return {"options": f"-csearch_path={schema}"}


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    context.configure(
        url=make_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode.

    In this scenario we need to create an Engine
    and associate a connection with the context.

    """
    connectable = create_engine(
        make_database_url(),
        poolclass=pool.NullPool,
        connect_args=make_connect_args(),
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
