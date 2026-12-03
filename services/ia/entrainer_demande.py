"""
Entraînement du Module A — prévision de la demande.

Lit un CSV de ventes quotidiennes par produit (en unité de base) et entraîne
un régresseur prédisant la demande du jour suivant à partir d'une fenêtre
glissante de 14 jours. Sauvegarde modeles/prevision_demande.joblib.

CSV attendu (donnees/entrainement_demande.csv), trié par produit puis par date :
    produit_id, date, quantite_base

Pour produire ce CSV : `python generer_donnees.py`.
Amorçage/benchmark possible avec « Store Item Demand Forecasting » (Kaggle).

Découpage CHRONOLOGIQUE avec origine glissante (note de cadrage, section 6).
Mélanger les jours au hasard laisserait le modèle apprendre sur des jours
postérieurs à ceux qu'il doit prédire, et l'erreur mesurée serait trop
optimiste (Bergmeir et Benítez, 2012). Ici :
  - le test porte sur les JOURS_TEST derniers jours, tous produits confondus ;
  - cette période est parcourue par blocs de PAS_ORIGINE jours. Pour chaque
    bloc, le modèle est réentraîné sur tous les jours qui le précèdent, puis
    évalué sur le bloc (la période d'apprentissage s'allonge d'un bloc à l'autre) ;
  - une fois l'évaluation faite, le modèle sauvegardé est réentraîné sur la
    totalité des données, pour profiter des jours les plus récents.

Usage :
    python entrainer_demande.py
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor

BASE = Path(__file__).resolve().parent
DONNEES = BASE / "donnees" / "entrainement_demande.csv"
MODELES = BASE / "modeles"
FENETRE = 14
JOURS_TEST = 14   # les deux dernières semaines
PAS_ORIGINE = 7   # le modèle est réentraîné chaque semaine de la période de test


def variables_fenetre(fenetre: list[float]) -> list[float]:
    """Doit rester cohérent avec application/main.py:_variables_demande()."""
    valeurs = np.array(fenetre[-FENETRE:], dtype=float)
    sept_derniers = valeurs[-7:]
    return [valeurs.mean(), sept_derniers.mean(), valeurs.max(), valeurs.min(), float(len(valeurs))]


def construire_jeu(df: pd.DataFrame) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Renvoie les variables, la demande à prédire et la DATE du jour prédit.

    La date sert au découpage chronologique : un exemple appartient au jour
    qu'il prédit, pas aux jours de sa fenêtre.
    """
    X, y, dates = [], [], []
    for _, groupe in df.sort_values(["produit_id", "date"]).groupby("produit_id"):
        serie = groupe["quantite_base"].to_list()
        jours = groupe["date"].to_list()
        for i in range(FENETRE, len(serie)):
            X.append(variables_fenetre(serie[i - FENETRE : i]))
            y.append(serie[i])  # demande du jour suivant la fenêtre
            dates.append(jours[i])
    return np.array(X), np.array(y), np.array(dates, dtype="datetime64[ns]")


def decouper_origine_glissante(
    dates: np.ndarray, jours_test: int = JOURS_TEST, pas: int = PAS_ORIGINE
) -> list[tuple[np.datetime64, np.ndarray, np.ndarray]]:
    """Renvoie un triplet (origine, masque_entrainement, masque_test) par bloc testé.

    L'apprentissage ne contient que des jours STRICTEMENT antérieurs au premier
    jour du bloc testé.
    """
    jours = np.unique(dates)  # triés
    if len(jours) <= jours_test:
        raise ValueError(
            f"Pas assez de jours pour évaluer le modèle : {len(jours)} jours prévisibles, "
            f"il en faut plus de {jours_test} (plus les {FENETRE} jours de la première fenêtre)."
        )
    jours_testes = jours[-jours_test:]
    decoupes = []
    for debut in range(0, jours_test, pas):
        bloc = jours_testes[debut : debut + pas]
        origine = bloc[0]
        decoupes.append((origine, dates < origine, np.isin(dates, bloc)))
    return decoupes


def main() -> None:
    if not DONNEES.exists():
        raise SystemExit(
            f"Données introuvables : {DONNEES}\n"
            "Génère-les avec `python generer_donnees.py`."
        )

    df = pd.read_csv(DONNEES, parse_dates=["date"])
    X, y, dates = construire_jeu(df)

    if len(X) < 20:
        print(f"⚠️  Peu d'exemples ({len(X)}). Le service utilisera l'heuristique "
              "tant que l'historique est court — c'est attendu au démarrage.")

    try:
        decoupes = decouper_origine_glissante(dates)
    except ValueError as erreur:
        raise SystemExit(str(erreur)) from erreur

    print(f"Évaluation chronologique sur les {JOURS_TEST} derniers jours, "
          f"modèle réentraîné tous les {PAS_ORIGINE} jours :")
    ecarts = []
    for origine, masque_entrainement, masque_test in decoupes:
        modele = GradientBoostingRegressor(random_state=42)
        modele.fit(X[masque_entrainement], y[masque_entrainement])
        ecarts_bloc = np.abs(y[masque_test] - modele.predict(X[masque_test]))
        ecarts.append(ecarts_bloc)
        fin_bloc = dates[masque_test].max()
        print(f"  du {pd.Timestamp(origine):%d/%m/%Y} au {pd.Timestamp(fin_bloc):%d/%m/%Y} : "
              f"appris sur {masque_entrainement.sum()} exemples antérieurs, "
              f"erreur absolue moyenne {ecarts_bloc.mean():.3f} sur {masque_test.sum()} prévisions")

    erreur = np.concatenate(ecarts).mean()
    print(f"Erreur absolue moyenne (unité de base/jour) : {erreur:.3f}")

    modele = GradientBoostingRegressor(random_state=42)
    modele.fit(X, y)

    MODELES.mkdir(exist_ok=True)
    joblib.dump(modele, MODELES / "prevision_demande.joblib")
    print(f"[OK] Modèle réentraîné sur les {len(X)} exemples et sauvegardé -> "
          f"{MODELES / 'prevision_demande.joblib'}")

    # Le service n'emploie le modèle que dans cette plage : les arbres n'extrapolent pas.
    domaine = {
        "origine": f"{len(X)} exemples de {DONNEES.name}",
        "variables": ["moyenne_14j", "moyenne_7j", "max_14j", "min_14j", "nb_jours"],
        "min": X.min(axis=0).tolist(),
        "max": X.max(axis=0).tolist(),
    }
    (MODELES / "domaine_demande.json").write_text(
        json.dumps(domaine, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
