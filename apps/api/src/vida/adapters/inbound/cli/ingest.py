"""CLI de ingesta: `uv run vida-ingest todo` (Aimé, P3-1). Esqueleto de P1."""

import typer

app = typer.Typer(help="Ingesta de dades obertes a data/vida.duckdb")


@app.command()
def todo() -> None:
    """Descarrega i carrega tots els datasets del catàleg."""
    typer.echo("La ingesta encara no està implementada (P3-1).")
    raise typer.Exit(code=1)


@app.command()
def dataset(nom: str) -> None:
    """Descarrega i carrega un sol dataset."""
    typer.echo(f"La ingesta de «{nom}» encara no està implementada (P3-1).")
    raise typer.Exit(code=1)
