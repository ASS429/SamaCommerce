<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\Feature\Outils\CreationComptes;
use Tests\TestCase;

/** « Appareils connectés » : la liste des sessions, et déconnecter les autres seulement. */
class AppareilsConnectesTest extends TestCase
{
    use CreationComptes;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_la_liste_montre_chaque_appareil_et_reconnait_celui_ci(): void
    {
        $this->postJson('/api/auth/inscription', [
            'identifiant' => 'patron@test.sn', 'mot_de_passe' => 'Password123', 'nom_appareil' => 'ordi-1a2b3c4d',
        ])->assertCreated();
        $jeton = $this->postJson('/api/auth/connexion', [
            'identifiant' => 'patron@test.sn', 'mot_de_passe' => 'Password123', 'nom_appareil' => 'mobile-9z8y7x6w',
        ])->assertOk()->json('jeton');

        $appareils = $this->getJson('/api/auth/appareils', $this->entetes($jeton))->assertOk()->json();

        $this->assertCount(2, $appareils);
        $actuels = array_values(array_filter($appareils, fn ($a) => $a['actuel']));
        $this->assertCount(1, $actuels);
        $this->assertSame('telephone', $actuels[0]['type']);
        $this->assertContains('ordinateur', array_column($appareils, 'type'));
        // L'identifiant d'appareil ne sort pas : il ne dit rien à personne.
        $this->assertArrayNotHasKey('name', $appareils[0]);
    }

    /** Un jeton expiré ne connecte plus personne : il n'apparaît pas. */
    public function test_un_jeton_expire_n_est_pas_un_appareil_connecte(): void
    {
        [$proprietaire, $jeton] = $this->inscrireCommercant();
        $ancien = $proprietaire->createToken('mobile-ancien');
        $ancien->accessToken->forceFill(['created_at' => now()->subMinutes((int) config('sanctum.expiration') + 60)])->save();

        $appareils = $this->getJson('/api/auth/appareils', $this->entetes($jeton))->assertOk()->json();

        $this->assertCount(1, $appareils);
        $this->assertTrue($appareils[0]['actuel']);
    }

    /** Changer son mot de passe : l'actuel est exigé, les autres appareils tombent, pas celui-ci. */
    public function test_changer_son_mot_de_passe(): void
    {
        $this->postJson('/api/auth/inscription', [
            'identifiant' => 'patron@test.sn', 'mot_de_passe' => 'Password123', 'nom_appareil' => 'ordi-1a2b3c4d',
        ])->assertCreated();
        $jeton = $this->postJson('/api/auth/connexion', [
            'identifiant' => 'patron@test.sn', 'mot_de_passe' => 'Password123', 'nom_appareil' => 'mobile-9z8y7x6w',
        ])->assertOk()->json('jeton');

        $this->putJson('/api/auth/mot-de-passe', ['mot_de_passe_actuel' => 'Faux12345', 'mot_de_passe' => 'Nouveau2026'], $this->entetes($jeton))
            ->assertStatus(422)->assertJsonValidationErrors('mot_de_passe_actuel');
        $this->putJson('/api/auth/mot-de-passe', ['mot_de_passe_actuel' => 'Password123', 'mot_de_passe' => 'court'], $this->entetes($jeton))
            ->assertStatus(422)->assertJsonValidationErrors('mot_de_passe');
        $this->putJson('/api/auth/mot-de-passe', ['mot_de_passe_actuel' => 'Password123', 'mot_de_passe' => 'Nouveau2026'], $this->entetes($jeton))->assertOk();

        $this->assertCount(1, $this->getJson('/api/auth/appareils', $this->entetes($jeton))->assertOk()->json());
        $this->postJson('/api/auth/connexion', ['identifiant' => 'patron@test.sn', 'mot_de_passe' => 'Password123'])->assertStatus(422);
        $this->postJson('/api/auth/connexion', ['identifiant' => 'patron@test.sn', 'mot_de_passe' => 'Nouveau2026'])->assertOk();
    }

    /** Le compte public de démonstration garde son mot de passe. */
    public function test_la_demo_ne_change_pas_de_mot_de_passe(): void
    {
        $demo = \App\Models\Utilisateur::create(['identifiant' => config('app.compte_demo'), 'mot_de_passe' => bcrypt('password'), 'role' => 'commercant']);
        $jeton = $demo->createToken('ordi-demo')->plainTextToken;

        $this->putJson('/api/auth/mot-de-passe', ['mot_de_passe_actuel' => 'password', 'mot_de_passe' => 'Nouveau2026'], $this->entetes($jeton))->assertForbidden();
    }

    public function test_deconnecter_les_autres_garde_cet_appareil(): void
    {
        [$proprietaire, $jeton] = $this->inscrireCommercant();
        $proprietaire->createToken('mobile-autre');
        $proprietaire->createToken('ordi-autre');

        $this->postJson('/api/auth/deconnexion-autres', [], $this->entetes($jeton))
            ->assertOk()->assertJsonPath('deconnectes', 2);

        $this->assertSame(1, $proprietaire->fresh()->tokens()->count());
        $this->getJson('/api/auth/moi', $this->entetes($jeton))->assertOk();
    }
}
