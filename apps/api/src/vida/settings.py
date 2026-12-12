"""Configuració llegida de `apps/api/.env` (capa de composició)."""

from functools import lru_cache
from pathlib import Path

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

# Noms curts dels 11 ports, tal com s'escriuen a FAKE_PORTS.
PORTS: tuple[str, ...] = (
    "llm",  # AgentLLMPort
    "stt",  # TranscripcioPort
    "tts",  # VeuPort
    "decide",  # DecisioPort
    "consulta",  # ConsultaDadesPort
    "cataleg",  # CatalegPort
    "guarda",  # GuardaSQLPort
    "export",  # ExportadorPort
    "informe",  # RenderInformePort
    "fitxers",  # FitxersPort
    "converses",  # ConversesPort
)

# Model d'Aina que fa servir cada port (per a GET /salut).
MODELS_PER_PORT: dict[str, tuple[str, ...]] = {
    "llm": ("prelude-9b", "alia-40b"),
    "stt": ("whisper-large-v3-ca",),
    "tts": ("matxa-tts-ca",),
    "decide": ("catdecide-1",),
}

_API_DIR = Path(__file__).resolve().parents[2]
_REPO_DIR = _API_DIR.parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_API_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Clau d'Aina (D57). S'accepta el nom antic HELMCODE_API_KEY com a àlies.
    aina_api_key: SecretStr = Field(
        default=SecretStr(""),
        validation_alias=AliasChoices("AINA_API_KEY", "HELMCODE_API_KEY"),
    )
    # URL oficial de l'AinaHack 2026 (BSC, D57).
    aina_base_url: str = "https://hackathon-api.applied-intelligence.bsc.es/v1"
    use_fakes: bool = False
    fake_ports: str = ""
    duckdb_path: Path = Path("../../data/vida.duckdb")
    sqlite_path: Path = Path("../../data/vida_converses.sqlite")
    tmp_dir: Path = Path("/tmp/vida")
    tts_voice: int = 3
    cors_origin: str = "http://localhost:5173"
    rate_limit: str = "30/minute"
    sql_timeout_s: float = 5
    catalog_dir: Path = _REPO_DIR / "data" / "catalog"

    def ports_en_fake(self) -> list[str]:
        """Ports que fan servir fake: tots amb USE_FAKES, o els llistats a FAKE_PORTS."""
        if self.use_fakes:
            return list(PORTS)
        demanats = {p.strip().lower() for p in self.fake_ports.split(",") if p.strip()}
        desconeguts = demanats - set(PORTS)
        if desconeguts:
            raise ValueError(
                f"FAKE_PORTS conté puertos desconeguts: {sorted(desconeguts)}. Vàlids: {PORTS}"
            )
        return [p for p in PORTS if p in demanats]

    def te_clau_aina(self) -> bool:
        return bool(self.aina_api_key.get_secret_value())


@lru_cache
def get_settings() -> Settings:
    return Settings()
