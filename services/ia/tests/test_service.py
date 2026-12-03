"""
Tests du micro-service IA.

Les empreintes (tests/empreintes_avant_francisation.json) ont été enregistrées
sur le code d'origine, AVANT la traduction en français, avec les modèles
entraînés réels : 42 prévisions et 1 299 scores de crédit, entrées invalides
comprises. Elles prouvent que les routes françaises calculent exactement les
mêmes résultats que les routes d'origine. Celles-ci (/forecast, /credit-score,
/health) ont été retirées le 01/10/2026 (étape 5 du glossaire) : l'API
n'appelait plus que les routes françaises depuis le 29/09.
"""
from __future__ import annotations

import json
import warnings
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from application import main
from application.main import application

EMPREINTES = json.loads((Path(__file__).parent / "empreintes_avant_francisation.json").read_text(encoding="utf-8"))

# Traduction de l'ancien contrat vers le nouveau (glossaire, section 10).
CHAMPS = {
    "product_id": "produit_id",
    "current_stock_base": "stock_actuel_base",
    "history_daily_base": "historique_jour_base",
    "avg_daily_demand_base": "demande_moyenne_jour_base",
    "days_until_stockout": "jours_avant_rupture",
    "recommended_reorder_base": "reassort_conseille_base",
    "method": "methode",
    "amount": "montant",
    "due_in_days": "jours_avant_echeance",
    "past_credits": "credits_passes",
    "past_repaid_on_time": "rembourses_a_temps",
    "avg_days_late": "retard_moyen_jours",
    "risk": "risque",
    "reasons": "raisons",
    "score": "score",
}
VALEURS = {"model": "modele", "heuristic": "heuristique", "green": "vert", "amber": "orange", "red": "rouge"}


@pytest.fixture(scope="module")
def client() -> TestClient:
    warnings.filterwarnings("ignore")
    return TestClient(application)


def _traduire(dico: dict) -> dict:
    return {CHAMPS[c]: (VALEURS.get(v, v) if isinstance(v, str) else v) for c, v in dico.items()}


@pytest.mark.parametrize("module,route", [("prevision", "/prevision"), ("credit", "/score-credit")])
def test_les_routes_francaises_calculent_la_meme_chose(client, module, route):
    valides = [e for e in EMPREINTES[module] if e["statut"] == 200]
    assert len(valides) > 40
    for empreinte in valides:
        entree, sortie = _traduire(empreinte["entree"]), _traduire(empreinte["sortie"])
        r = client.post(route, json=entree)
        assert r.status_code == 200, entree
        historique = [h for h in entree.get("historique_jour_base", []) if h is not None]
        if module == "prevision" and sortie["methode"] == "modele" and not main._dans_le_domaine(main._variables_demande(historique)):
            # Correction du 03/12/2026 : ces empreintes enregistraient le modèle
            # employé hors de sa plage d'entraînement (4,376/j pour un historique
            # nul). C'est désormais la moyenne pondérée qui répond.
            assert r.json()["methode"] == "heuristique", entree
            assert r.json()["demande_moyenne_jour_base"] == round(main._moyenne_ponderee(historique), 3), entree
        else:
            assert r.json() == sortie, entree


@pytest.mark.parametrize("route,corps", [("/prevision", {"produit_id": "x"}), ("/score-credit", {"montant": "abc"}), ("/score-credit", {})])
def test_une_entree_invalide_est_refusee(client, route, corps):
    assert client.post(route, json=corps).status_code == 422


def _prevoir(client, historique: list[float]) -> dict:
    corps = {"produit_id": 1, "stock_actuel_base": 10, "historique_jour_base": historique}
    return client.post("/prevision", json=corps).json()


@pytest.mark.parametrize("historique,attendu", [
    ([0.0] * 30, 0.0),      # produit qui ne se vend pas (le modèle disait 4,376/j)
    ([200.0] * 30, 200.0),  # gros volume (le modèle disait 4,929/j)
    ([5.0, 3.0], 3.667),    # produit créé il y a deux jours
])
def test_hors_de_sa_plage_le_modele_cede_la_place_a_la_moyenne_ponderee(client, historique, attendu):
    reponse = _prevoir(client, historique)
    assert reponse["methode"] == "heuristique"
    assert reponse["demande_moyenne_jour_base"] == attendu


def test_dans_sa_plage_le_modele_repond(client):
    # moyenne 5, maximum 6, minimum 4 sur 14 jours : au cœur des données d'entraînement
    assert _prevoir(client, [4.0, 6.0] * 7)["methode"] == "modele"


def test_la_plage_couvre_tous_les_seuils_du_modele():
    # Un fichier de plage qui ne viendrait pas des données du modèle se trahirait ici.
    for arbre in main.modele_demande.estimators_.ravel():
        for variable, seuil in zip(arbre.tree_.feature, arbre.tree_.threshold):
            if variable >= 0:
                assert main.domaine_demande["min"][variable] <= seuil <= main.domaine_demande["max"][variable]


def test_sante(client):
    assert client.get("/sante").json() == {"statut": "ok", "modele_demande": True, "modele_credit": True}


@pytest.mark.parametrize("methode,ancienne_route", [("post", "/forecast"), ("post", "/credit-score"), ("get", "/health")])
def test_les_routes_d_origine_ont_disparu(client, methode, ancienne_route):
    assert getattr(client, methode)(ancienne_route).status_code == 404


def test_les_modeles_deployes_portent_les_noms_francais():
    """Sans ce contrôle, un ancien .joblib resté en place passerait inaperçu :
    les prédictions sont identiques, seuls les noms de variables diffèrent."""
    assert list(main.modele_credit.feature_names_in_) == [
        "montant", "jours_avant_echeance", "credits_passes", "taux_rembourse", "retard_moyen_jours",
    ]
    assert main.modele_demande is not None
