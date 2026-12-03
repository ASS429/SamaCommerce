<?php

namespace Tests\Feature;

use App\Models\Produit;
use App\Models\Vente;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Feature\Outils\CreationComptes;
use Tests\TestCase;

/**
 * GET /api/ia/reappro — la série de ventes envoyée au service d'IA (03/12/2026).
 *
 * Elle comptait 30 jours quoi qu'il arrive : les jours d'avant la création du
 * produit valaient 0, et la journée en cours, inachevée, aussi. Un produit créé
 * la veille ressemblait donc à un vieux produit qui ne se vend pas.
 */
class PrevisionDemandeTest extends TestCase
{
    use CreationComptes, RefreshDatabase;

    private function produit($proprietaire, string $nom, string $creeLe): Produit
    {
        $produit = Produit::create([
            'utilisateur_id' => $proprietaire->id, 'boutique_id' => $proprietaire->boutique_active_id,
            'nom' => $nom, 'prix_vente' => 100, 'prix_achat' => 50, 'stock' => 20,
        ]);
        $produit->forceFill(['cree_le' => $creeLe])->saveQuietly(); // `cree_le` hors de $fillable

        return $produit;
    }

    private function vendre($proprietaire, Produit $produit, int $quantite, string $date): void
    {
        Vente::create([
            'utilisateur_id' => $proprietaire->id, 'boutique_id' => $proprietaire->boutique_active_id,
            'produit_id' => $produit->id, 'quantite' => $quantite, 'total' => 100 * $quantite,
            'moyen_paiement' => 'especes', 'paye' => true,
        ])->forceFill(['cree_le' => $date])->saveQuietly();
    }

    /** @return array{0: string, 1: Produit, 2: Produit} */
    private function preparer(): array
    {
        $this->travelTo('2026-12-03 15:00:00');
        [$proprietaire, $jeton] = $this->inscrireCommercant();

        $recent = $this->produit($proprietaire, 'Bissap', '2026-11-30 09:00:00');
        $this->vendre($proprietaire, $recent, 5, '2026-12-01 10:00:00');
        $this->vendre($proprietaire, $recent, 3, '2026-12-02 18:00:00');
        $this->vendre($proprietaire, $recent, 10, '2026-12-03 11:00:00'); // aujourd'hui : pas encore compté

        $ancien = $this->produit($proprietaire, 'Savon', '2026-09-01 09:00:00');

        return [$jeton, $recent, $ancien];
    }

    public function test_la_serie_commence_a_la_creation_et_s_arrete_hier(): void
    {
        [$jeton, $recent, $ancien] = $this->preparer();
        config(['services.ia.url' => 'https://ia.test']);
        Http::fake(['https://ia.test/prevision' => Http::response(['methode' => 'modele'])]);

        $this->withToken($jeton)->getJson('/api/ia/reappro')->assertOk();

        $series = [];
        Http::assertSent(function ($requete) use (&$series) {
            $series[$requete['produit_id']] = $requete['historique_jour_base'];

            return true;
        });
        // Du 30/11 (création) au 02/12 : la vente du jour n'y est pas.
        $this->assertSame([0.0, 5.0, 3.0], $series[$recent->id]);
        // Produit ancien : les 30 jours complets, du 03/11 au 02/12.
        $this->assertSame(array_fill(0, 30, 0.0), $series[$ancien->id]);
    }

    public function test_le_repli_calcule_sur_la_meme_serie(): void
    {
        [$jeton, $recent, $ancien] = $this->preparer();
        config(['services.ia.url' => '']); // IA absente : moyenne pondérée côté API

        $lignes = collect($this->withToken($jeton)->getJson('/api/ia/reappro')->assertOk()->json())->keyBy('produit_id');

        // (0×1 + 5×2 + 3×3) / (1 + 2 + 3) = 19/6
        $this->assertSame(3.167, $lignes[$recent->id]['moyenne_jour_affichee']);
        $this->assertSame('heuristique', $lignes[$recent->id]['methode']);
        // Rien vendu en 30 jours : ni rupture annoncée, ni commande conseillée.
        $this->assertEquals(0, $lignes[$ancien->id]['moyenne_jour_affichee']);
        $this->assertNull($lignes[$ancien->id]['jours_avant_rupture']);
        $this->assertEquals(0, $lignes[$ancien->id]['a_commander_affiche']);
    }
}
