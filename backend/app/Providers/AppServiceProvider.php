<?php

namespace App\Providers;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    // Run auto-setup only once per process lifetime
    private static bool $booted = false;

    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        if (static::$booted) return;
        static::$booted = true;

        $shouldAutoDeploy = !$this->app->runningInConsole() && (
            $this->app->environment('local', 'testing') ||
            filter_var((string) env('AUTO_DEPLOY_DATABASE', false), FILTER_VALIDATE_BOOL)
        );

        if ($shouldAutoDeploy) {
            try {
                $dbName   = config('database.connections.mysql.database');
                $host     = config('database.connections.mysql.host');
                $port     = config('database.connections.mysql.port', 3306);
                $username = config('database.connections.mysql.username');
                $password = config('database.connections.mysql.password');
                $sslCa    = $this->resolveMysqlSslCa();

                $pdoOptions = [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION];
                if ($sslCa) {
                    $pdoOptions[\PDO::MYSQL_ATTR_SSL_CA] = $sslCa;
                    $pdoOptions[\PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
                }

                // Connect WITHOUT a database to CREATE it if missing
                $pdo = new \PDO(
                    "mysql:host={$host};port={$port};charset=utf8mb4",
                    $username,
                    $password,
                    $pdoOptions
                );
                $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                unset($pdo);

                Artisan::call('migrate', ['--force' => true]);

                // Seed admin if users table is empty
                if (\App\Models\User::count() === 0) {
                    Artisan::call('db:seed', ['--class' => 'AdminSeeder', '--force' => true]);
                }

                // Seed demo sellers if directory is empty
                if (\App\Models\VerifiedDirectory::count() === 0) {
                    Artisan::call('db:seed', ['--class' => 'DemoSeeder', '--force' => true]);
                }
            } catch (\Exception $e) {
                \Illuminate\Support\Facades\Log::warning('Auto-migrate skipped: ' . $e->getMessage());
            }
        }
    }

    private function resolveMysqlSslCa(): ?string
    {
        $configuredPath = env('MYSQL_ATTR_SSL_CA');

        if (is_string($configuredPath) && $configuredPath !== '' && is_readable($configuredPath)) {
            return $configuredPath;
        }

        foreach ([
            '/etc/ssl/certs/ca-certificates.crt',
            '/etc/pki/tls/certs/ca-bundle.crt',
            '/etc/pki/ca-trust/extracted/pem/tls-ca-bundle.pem',
            '/etc/ssl/certs/ca-bundle.crt',
            '/etc/ssl/cert.pem',
            '/etc/pki/tls/cacert.pem',
        ] as $candidate) {
            if (is_readable($candidate)) {
                return $candidate;
            }
        }

        return null;
    }
}
