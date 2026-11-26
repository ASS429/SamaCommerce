"""
Tests du découpage chronologique des scripts d'entraînement.

Ils vérifient la règle annoncée dans la note de cadrage (section 6) : le test
porte toujours sur une période postérieure à l'apprentissage, et un crédit
n'est appris que si son issue était connue à la date de coupure.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import pytest

import entrainer_credit
import entrainer_demande


def _ventes(produits: int, jours: int) -> pd.DataFrame:
    debut = pd.Timestamp("2026-01-01")
    lignes = [
        [p, debut + pd.Timedelta(days=j), float(j % 7 + p)]
        for p in range(1, produits + 1)
        for j in range(jours)
    ]
    return pd.DataFrame(lignes, columns=["produit_id", "date", "quantite_base"])


def test_la_demande_est_testee_apres_l_apprentissage():
    _, _, dates = entrainer_demande.construire_jeu(_ventes(produits=2, jours=60))
    decoupes = entrainer_demande.decouper_origine_glissante(dates, jours_test=14, pas=7)

    assert len(decoupes) == 2
    for origine, masque_entrainement, masque_test in decoupes:
        assert dates[masque_entrainement].max() < dates[masque_test].min() == origine
        assert not (masque_entrainement & masque_test).any()

    # Les blocs testés couvrent exactement les 14 derniers jours.
    testes = np.unique(np.concatenate([dates[t] for _, _, t in decoupes]))
    assert list(testes) == list(np.unique(dates)[-14:])

    # L'origine glisse : le second bloc apprend aussi sur les jours du premier.
    (_, _, test_1), (_, entrainement_2, _) = decoupes
    assert (entrainement_2 | ~test_1).all()


def test_la_demande_refuse_un_historique_trop_court():
    _, _, dates = entrainer_demande.construire_jeu(_ventes(produits=1, jours=20))  # 6 jours prévisibles
    with pytest.raises(ValueError, match="Pas assez de jours"):
        entrainer_demande.decouper_origine_glissante(dates, jours_test=14, pas=7)


def _credits(jours: int, delai: int) -> pd.DataFrame:
    debut = pd.Timestamp("2026-01-01")
    return pd.DataFrame({
        "date_credit": [(debut + pd.Timedelta(days=j)).date().isoformat() for j in range(jours)],
        "jours_avant_echeance": [delai] * jours,
    })


def test_un_credit_n_est_appris_que_si_son_issue_etait_connue():
    df = _credits(jours=100, delai=10)
    masque_entrainement, masque_test, coupure = entrainer_credit.decouper_chronologiquement(df, part_test=0.25)

    dates = pd.to_datetime(df["date_credit"])
    echeances = dates + pd.Timedelta(days=10)
    assert coupure == pd.Timestamp("2026-03-17")  # 1er janvier + 75 jours
    assert (dates[masque_test] >= coupure).all() and masque_test.sum() == 25
    assert (echeances[masque_entrainement] < coupure).all()
    assert not (masque_entrainement & masque_test).any()

    # Accordés dans les 10 jours avant la coupure : échus après, donc écartés.
    ecartes = ~masque_entrainement & ~masque_test
    assert ecartes.sum() == 10
    assert (dates[ecartes] < coupure).all() and (echeances[ecartes] >= coupure).all()


def test_le_credit_exige_une_date():
    df = _credits(jours=10, delai=7).drop(columns="date_credit")
    with pytest.raises(ValueError, match="date_credit"):
        entrainer_credit.decouper_chronologiquement(df)


def test_le_credit_refuse_un_historique_plus_court_que_les_delais():
    with pytest.raises(ValueError, match="Découpage impossible"):
        entrainer_credit.decouper_chronologiquement(_credits(jours=20, delai=30))


def test_les_donnees_du_depot_respectent_le_contrat():
    """Le CSV versionné doit pouvoir être découpé tel quel par le script."""
    df = pd.read_csv(Path(entrainer_credit.DONNEES))
    masque_entrainement, masque_test, _ = entrainer_credit.decouper_chronologiquement(df)
    assert masque_entrainement.any() and masque_test.any()
