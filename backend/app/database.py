from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)
UPLOADS_FATURAS_DIR = DATA_DIR / "uploads" / "faturas"
UPLOADS_EXTRATOS_DIR = DATA_DIR / "uploads" / "extratos"
UPLOADS_FATURAS_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_EXTRATOS_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = f"sqlite:///{DATA_DIR / 'financas.db'}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
