"""Excepcions del domini. Només `adapters/inbound/http/errors.py` les tradueix a HTTP."""

from vida.domain.models import CodiError


class ErrorVida(Exception):
    codi: CodiError = "ERROR_INTERN"
    missatge_per_defecte: str = "Hi ha hagut un error intern. Torna-ho a provar."

    def __init__(self, missatge: str | None = None, consulta_id: str | None = None) -> None:
        self.missatge = missatge or self.missatge_per_defecte
        self.consulta_id = consulta_id
        super().__init__(self.missatge)


class PeticioInvalida(ErrorVida):
    codi = "PETICIO_INVALIDA"
    missatge_per_defecte = "La petició no és vàlida."


class AudioInvalid(ErrorVida):
    codi = "AUDIO_INVALID"
    missatge_per_defecte = "No he pogut llegir l'àudio. Prova de gravar-lo de nou."


class AudioMassaLlarg(ErrorVida):
    codi = "AUDIO_MASSA_LLARG"
    missatge_per_defecte = "L'àudio és massa llarg. El màxim són 30 segons."


class NoTrobat(ErrorVida):
    codi = "NO_TROBAT"
    missatge_per_defecte = "No he trobat el que demanes."


class SqlBloquejada(ErrorVida):
    codi = "SQL_BLOQUEJADA"
    missatge_per_defecte = "He bloquejat una consulta que no era segura."

    def __init__(self, motiu: str, sql: str = "", consulta_id: str | None = None) -> None:
        self.motiu = motiu
        self.sql = sql
        super().__init__(None, consulta_id)


class ForaAbast(ErrorVida):
    codi = "FORA_ABAST"
    missatge_per_defecte = "Aquesta pregunta queda fora de les dades que conec."


class SenseDades(ErrorVida):
    codi = "SENSE_DADES"
    missatge_per_defecte = "No he trobat dades per respondre aquesta pregunta."


class ErrorConsulta(SenseDades):
    """DuckDB ha rebutjat una SQL ja validada (columna inexistent, tipus…).

    `detall` és el missatge tècnic de DuckDB: l'agent el retorna a l'LLM perquè
    corregeixi la SQL. Mai no s'ensenya a l'usuari (per a ell és un SENSE_DADES).
    """

    def __init__(self, detall: str, sql: str = "", consulta_id: str | None = None) -> None:
        self.detall = detall
        self.sql = sql
        super().__init__(None, consulta_id)


class ModelNoDisponible(ErrorVida):
    codi = "MODEL_NO_DISPONIBLE"
    missatge_per_defecte = (
        "Ara mateix el model d'IA no respon. Torna-ho a provar d'aquí a una estona."
    )


class TempsEsgotat(ErrorVida):
    codi = "TEMPS_ESGOTAT"
    missatge_per_defecte = "La consulta ha trigat massa. Prova de fer-la més concreta."


class NoImplementat(ErrorVida):
    """Buit de l'esquelet (P1-2): el seu propietari l'omple a la seva tasca."""

    codi = "ERROR_INTERN"
    missatge_per_defecte = "Aquesta funció encara no està disponible."


class NoAgregable(ErrorVida):
    """La SQL base no es pot apujar a aquest nivell sense inventar números (D62, `nivells.py`).

    La Fase 3b la captura i descarta aquest nivell: no arriba a l'usuari.
    """

    missatge_per_defecte = "No puc calcular aquest nivell amb les dades de la consulta."
