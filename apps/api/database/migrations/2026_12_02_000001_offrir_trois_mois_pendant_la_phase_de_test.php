<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Phase de test avec de vrais commerçants (décision du propriétaire, 02/12/2026) :
 * trois mois gratuits avec TOUTES les fonctionnalités.
 *
 *  - L'essai offert passe à 90 jours, sur le plan Entreprise (le seul qui
 *    coche tout, sans limite de boutiques, d'employés ni de produits).
 *  - Les comptes déjà inscrits en profitent aussi, à partir d'aujourd'hui,
 *    sauf s'ils paient déjà : un essai qui couvrirait leur période payée la
 *    ferait courir pour rien (« aucun jour perdu »).
 *
 * Les deux réglages restent modifiables dans Paramètres de l'administration.
 */
return new class extends Migration
{
    private const DUREE = 90;

    public function up(): void
    {
        $maintenant = Carbon::now();
        DB::table('reglages_abonnement')->update([
            'duree_essai_jours' => self::DUREE,
            'plan_essai' => 'entreprise',
            'modifie_le' => $maintenant,
        ]);

        $aujourdhui = Carbon::today()->toDateString();
        $finEssai = Carbon::today()->addDays(self::DUREE)->toDateString();
        DB::table('utilisateurs')
            ->where('role', '!=', 'admin')
            ->where(fn ($q) => $q->whereNull('essai_jusqu_au')->orWhere('essai_jusqu_au', '<', $finEssai))
            ->whereNotExists(fn ($q) => $q->select(DB::raw(1))->from('paiements_abonnement')
                ->whereColumn('paiements_abonnement.utilisateur_id', 'utilisateurs.id')
                ->where('statut', 'valide')
                ->where('fin_le', '>=', $aujourdhui))
            ->update(['essai_jusqu_au' => $finEssai]);
    }

    /** Retour aux réglages d'avant ; les essais déjà prolongés restent offerts. */
    public function down(): void
    {
        DB::table('reglages_abonnement')->update([
            'duree_essai_jours' => 30,
            'plan_essai' => 'pro',
            'modifie_le' => Carbon::now(),
        ]);
    }
};
