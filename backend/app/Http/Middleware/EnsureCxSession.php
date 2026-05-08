<?php

namespace App\Http\Middleware;

use App\Models\CustomerSession;
use App\Support\CxRequestContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCxSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $plainToken = $this->extractToken($request);
        if (!$plainToken) {
            return response()->json(['message' => 'Unauthorized CX session'], 401);
        }

        $tokenHash = hash('sha256', $plainToken);

        $session = CustomerSession::query()
            ->where('token_hash', $tokenHash)
            ->whereNull('revoked_at')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->with('customer')
            ->first();

        if (!$session || !$session->customer) {
            return response()->json(['message' => 'Unauthorized CX session'], 401);
        }

        $session->last_seen_at = now();
        $session->save();

        CxRequestContext::set($request, $session, $session->customer);

        return $next($request);
    }

    private function extractToken(Request $request): ?string
    {
        $headerToken = trim((string) $request->header('X-CX-Token', ''));
        if ($headerToken !== '') {
            return $headerToken;
        }

        $auth = trim((string) $request->header('Authorization', ''));
        if (str_starts_with($auth, 'Bearer ')) {
            return trim(substr($auth, 7));
        }

        return null;
    }
}
