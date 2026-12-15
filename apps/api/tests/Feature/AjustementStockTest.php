<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Outils\CreationComptes;
use Tests\TestCase;

/** Les « + » et « − » de l'écran Stock ne doivent jamais effacer une vente faite entre-temps. */
class AjustementStockTest extends TestCase
{
    use CreationComptes;
    use RefreshDatabase;

    public function test_un_ajustement_s_ajoute_a_une_vente_faite_entre_temps(): void
    {
        [, $jeton] = $this->inscrireCommercant();
        $p = $this->postJson('/api/produits', ['nom' => 'Sucre', 'prix_vente' => 700, 'stock' => 10], $this->entetes($jeton))->assertCreated()->json();

        // Un vendeur vend 3 sur un autre téléphone…
        $this->postJson('/api/ventes', ['produit_id' => $p['id'], 'quantite_base' => 3, 'prix_reel' => 700, 'moyen_paiement' => 'especes'], $this->entetes($jeton))->assertCreated();
        // … pendant que le patron, qui voyait encore 10, en ajoute 5.
        $this->postJson('/api/produits/'.$p['id'].'/ajuster', ['ecart' => 5], $this->entetes($jeton))->assertOk()->assertJsonPath('stock', 12);
    }

    public function test_le_stock_ne_descend_pas_sous_zero(): void
    {
        [, $jeton] = $this->inscrireCommercant();
        $p = $this->postJson('/api/produits', ['nom' => 'Pain', 'stock' => 2], $this->entetes($jeton))->assertCreated()->json();
        $this->postJson('/api/produits/'.$p['id'].'/ajuster', ['ecart' => -5], $this->entetes($jeton))->assertOk()->assertJsonPath('stock', 0);
        $this->postJson('/api/produits/'.$p['id'].'/ajuster', ['ecart' => 'beaucoup'], $this->entetes($jeton))->assertStatus(422);
    }

    public function test_on_n_ajuste_pas_le_produit_d_un_autre(): void
    {
        [, $jetonA] = $this->inscrireCommercant('a@test.sn');
        [, $jetonB] = $this->inscrireCommercant('b@test.sn');
        $p = $this->postJson('/api/produits', ['nom' => 'Huile', 'stock' => 4], $this->entetes($jetonA))->assertCreated()->json();
        $this->postJson('/api/produits/'.$p['id'].'/ajuster', ['ecart' => 1], $this->entetes($jetonB))->assertNotFound();
    }
}
