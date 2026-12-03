<?php

namespace Tests\Feature;

use App\Models\PaiementAbonnement;
use App\Models\ReglagesAbonnement;
use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** Migration du 02/12/2026 : trois mois offerts, toutes fonctionnalités, sans léser ceux qui paient. */
class PhaseDeTestTest extends TestCase
{
    use RefreshDatabase;

    private function compte(string $identifiant, array $champs = []): Utilisateur
    {
        return Utilisateur::create($champs + [
            'identifiant' => $identifiant, 'mot_de_passe' => bcrypt('MotDePasse2026'),
            'nom_commerce' => $identifiant, 'role' => 'commercant',
        ]);
    }

    public function test_les_comptes_existants_recoivent_trois_mois_sauf_ceux_qui_paient(): void
    {
        $this->travelTo(Carbon::parse('2026-12-02 09:00:00'));
        $expire = $this->compte('expire@test.sn', ['essai_jusqu_au' => '2026-11-01']);
        $jamais = $this->compte('jamais@test.sn');
        $deja = $this->compte('deja@test.sn', ['essai_jusqu_au' => '2027-06-01']);
        $payant = $this->compte('payant@test.sn', ['essai_jusqu_au' => '2026-11-01']);
        PaiementAbonnement::create([
            'utilisateur_id' => $payant->id, 'plan_code' => 'pro', 'periode' => 'mois', 'montant_attendu' => 5000,
            'montant_declare' => 5000, 'moyen' => 'wave', 'statut' => 'valide', 'debut_le' => '2026-11-20', 'fin_le' => '2026-12-19',
        ]);
        $admin = $this->compte('admin@test.sn', ['role' => 'admin']);

        (require database_path('migrations/2026_12_02_000001_offrir_trois_mois_pendant_la_phase_de_test.php'))->up();

        $this->assertSame('2027-03-02', $expire->fresh()->essai_jusqu_au->toDateString());
        $this->assertSame('2027-03-02', $jamais->fresh()->essai_jusqu_au->toDateString());
        $this->assertSame('2027-06-01', $deja->fresh()->essai_jusqu_au->toDateString());
        $this->assertSame('2026-11-01', $payant->fresh()->essai_jusqu_au->toDateString());
        $this->assertNull($admin->fresh()->essai_jusqu_au);

        ReglagesAbonnement::oublier();
        $reglages = ReglagesAbonnement::courants();
        $this->assertSame([90, 'entreprise'], [$reglages->duree_essai_jours, $reglages->plan_essai]);
    }
}
