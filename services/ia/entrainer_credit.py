"""
Entraînement du Module B — scoring de crédit client.

Lit un CSV d'historique de crédits et entraîne un classifieur qui prédit la
probabilité de remboursement (à temps). Sauvegarde le modèle dans
modeles/score_credit.joblib, chargé automatiquement par le service (application/main.py).

CSV attendu (donnees/entrainement_credit.csv), une ligne par vente à crédit passée :
    date_credit, montant, jours_avant_echeance, credits_passes, rembourses_a_temps, retard_moyen_jours, rembourse
où `rembourse` = 1 si remboursé à temps, 0 sinon, et `jours_avant_echeance` le
délai accordé (l'échéance tombe donc à date_credit + jours_avant_echeance).
Les colonnes credits_passes, rembourses_a_temps et retard_moyen_jours doivent
décrire le passé du client À LA DATE DU CRÉDIT, sans tenir compte des crédits
qui ont suivi.

Pour produire ce CSV : `python generer_donnees.py` (données synthétiques
d'amorçage). Pour le mémoire, on peut aussi amorcer/benchmarker avec le jeu
public « African Credit Scoring Challenge » (Zindi/Kaggle).

Découpage CHRONOLOGIQUE (note de cadrage, section 6) : on apprend sur les
crédits anciens et on teste sur les plus récents.
  - Test : les PART_TEST crédits les plus récents, selon date_credit.
  - Apprentissage : les crédits arrivés à ÉCHÉANCE avant la date de coupure,
    c'est-à-dire ceux dont on savait déjà, à cette date, s'ils avaient été
    remboursés à temps.
  - Les crédits accordés avant la coupure mais échus après sont écartés des
    deux côtés : les apprendre reviendrait à utiliser une issue encore inconnue
    à la date de coupure.
Une fois l'évaluation faite, le modèle sauvegardé est réentraîné sur tous les
crédits du fichier.

Usage :
    python entrainer_credit.py
"""
from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import classification_report, roc_auc_score

BASE = Path(__file__).resolve().parent
DONNEES = BASE / "donnees" / "entrainement_credit.csv"
MODELES = BASE / "modeles"
VARIABLES = ["montant", "jours_avant_echeance", "credits_passes", "taux_rembourse", "retard_moyen_jours"]
PART_TEST = 0.25


def construire_variables(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["taux_rembourse"] = np.where(
        df["credits_passes"] > 0, df["rembourses_a_temps"] / df["credits_passes"], 0.0
    )
    return df[VARIABLES]


def decouper_chronologiquement(
    df: pd.DataFrame, part_test: float = PART_TEST
) -> tuple[np.ndarray, np.ndarray, pd.Timestamp]:
    """Renvoie (masque_entrainement, masque_test, date_coupure)."""
    if "date_credit" not in df.columns:
        raise ValueError(
            "La colonne date_credit manque : sans elle, impossible de séparer les crédits "
            "anciens des récents. Régénère les données avec `python generer_donnees.py`."
        )
    dates = pd.to_datetime(df["date_credit"])
    date_coupure = dates.sort_values().iloc[int(len(dates) * (1 - part_test))]
    echeances = dates + pd.to_timedelta(df["jours_avant_echeance"], unit="D")
    masque_test = (dates >= date_coupure).to_numpy()
    masque_entrainement = (echeances < date_coupure).to_numpy()
    if not masque_entrainement.any() or not masque_test.any():
        raise ValueError(
            f"Découpage impossible avec la coupure du {date_coupure:%d/%m/%Y} : "
            f"{masque_entrainement.sum()} crédits pour apprendre, {masque_test.sum()} pour tester. "
            "Il faut un historique plus long que les délais accordés."
        )
    return masque_entrainement, masque_test, date_coupure


def main() -> None:
    if not DONNEES.exists():
        raise SystemExit(
            f"Données introuvables : {DONNEES}\n"
            "Génère-les avec `python generer_donnees.py`, "
            "ou place un CSV au format attendu."
        )

    df = pd.read_csv(DONNEES)
    X = construire_variables(df)
    y = df["rembourse"].astype(int)

    try:
        masque_entrainement, masque_test, date_coupure = decouper_chronologiquement(df)
    except ValueError as erreur:
        raise SystemExit(str(erreur)) from erreur

    ecartes = len(df) - masque_entrainement.sum() - masque_test.sum()
    print(f"Coupure au {date_coupure:%d/%m/%Y} : {masque_entrainement.sum()} crédits échus avant "
          f"pour apprendre, {masque_test.sum()} crédits accordés depuis pour tester, "
          f"{ecartes} écartés (accordés avant, échus après).")

    X_entrainement, y_entrainement = X[masque_entrainement], y[masque_entrainement]
    X_test, y_test = X[masque_test], y[masque_test]

    modele = GradientBoostingClassifier(random_state=42)
    modele.fit(X_entrainement, y_entrainement)

    if y_test.nunique() > 1:
        probabilites = modele.predict_proba(X_test)[:, 1]
        print(f"AUC : {roc_auc_score(y_test, probabilites):.3f}")
        print(classification_report(y_test, modele.predict(X_test)))

    modele = GradientBoostingClassifier(random_state=42)
    modele.fit(X, y)

    MODELES.mkdir(exist_ok=True)
    joblib.dump(modele, MODELES / "score_credit.joblib")
    print(f"[OK] Modèle réentraîné sur les {len(X)} crédits et sauvegardé -> "
          f"{MODELES / 'score_credit.joblib'}")


if __name__ == "__main__":
    main()
