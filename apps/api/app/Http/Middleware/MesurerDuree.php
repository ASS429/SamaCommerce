<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Symfony\Component\HttpFoundation\Response;

/**
 * En-tête standard `Server-Timing` : où passe le temps d'une réponse
 * (démarrage de PHP, connexion à la base, requêtes SQL, total). Lisible avec
 * curl ou dans l'onglet Réseau du navigateur ; sert à mesurer la lenteur en
 * production sans accès aux journaux de Render. Aucune donnée, que des durées.
 */
class MesurerDuree
{
    public function handle(Request $requete, Closure $suivant): Response
    {
        $debut = microtime(true);
        $connexion = null;
        // Avec un jeton, la base sera interrogée de toute façon : on ouvre la
        // connexion ici pour en mesurer le coût à part.
        if ($requete->bearerToken()) {
            DB::connection()->getPdo();
            $connexion = (microtime(true) - $debut) * 1000;
        }
        $nombre = 0;
        $dureeSql = 0.0;
        Event::listen(QueryExecuted::class, function (QueryExecuted $q) use (&$nombre, &$dureeSql) {
            $nombre++;
            $dureeSql += $q->time;
        });

        $reponse = $suivant($requete);

        $mesures = [];
        if (defined('LARAVEL_START')) {
            $mesures[] = sprintf('demarrage;dur=%.1f', ($debut - LARAVEL_START) * 1000);
        }
        if ($connexion !== null) {
            $mesures[] = sprintf('connexion-bd;dur=%.1f', $connexion);
        }
        $mesures[] = sprintf('requetes-bd;dur=%.1f;desc="%d"', $dureeSql, $nombre);
        $mesures[] = sprintf('total;dur=%.1f', (microtime(true) - (defined('LARAVEL_START') ? LARAVEL_START : $debut)) * 1000);
        $reponse->headers->set('Server-Timing', implode(', ', $mesures));

        return $reponse;
    }
}
