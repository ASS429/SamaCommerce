<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Outils\CreationComptes;
use Tests\TestCase;

/** Recevoir une commande met le stock à jour UNE fois, dans la bonne unité. */
class ReceptionCommandeTest extends TestCase
{
    use CreationComptes;
    use RefreshDatabase;

    public function test_recevoir_deux_fois_n_ajoute_le_stock_qu_une_fois(): void
    {
        [, $jeton] = $this->inscrireCommercant();
        $p = $this->postJson('/api/produits', ['nom' => 'Huile', 'stock' => 4], $this->entetes($jeton))->assertCreated()->json();
        $c = $this->postJson('/api/commandes', ['lignes' => [['produit_id' => $p['id'], 'quantite' => 6, 'prix_unitaire' => 1000]]], $this->entetes($jeton))->assertCreated()->json();
        $id = $c['id'] ?? $c['commande']['id'];

        $this->patchJson("/api/commandes/{$id}/recevoir", [], $this->entetes($jeton))->assertOk();
        $this->patchJson("/api/commandes/{$id}/recevoir", [], $this->entetes($jeton))->assertOk()->assertJsonPath('message', 'Cette commande était déjà reçue : le stock n\'a pas changé');
        $this->assertSame(10, $this->getJson('/api/produits/'.$p['id'], $this->entetes($jeton))->json('stock'));
    }

    public function test_un_produit_au_kilo_recoit_des_kilos(): void
    {
        [, $jeton] = $this->inscrireCommercant();
        $p = $this->postJson('/api/produits', ['nom' => 'Riz', 'stock' => 2000, 'unite_base' => 'g'], $this->entetes($jeton))->assertCreated()->json();
        $c = $this->postJson('/api/commandes', ['lignes' => [['produit_id' => $p['id'], 'quantite' => 25, 'prix_unitaire' => 500]]], $this->entetes($jeton))->assertCreated()->json();
        $this->patchJson('/api/commandes/'.($c['id'] ?? $c['commande']['id']).'/recevoir', [], $this->entetes($jeton))->assertOk();
        $this->assertSame(27000, $this->getJson('/api/produits/'.$p['id'], $this->entetes($jeton))->json('stock')); // 2 kg + 25 kg
    }
}
