<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class SellerPermissionMiddleware
{
    public function handle(Request $request, Closure $next, string $permissions)
    {
        $user = $request->user();

        if (!$user || !$user->isSeller()) {
            return response()->json(['message' => 'Unauthorized. Seller access required.'], 403);
        }

        $token = $user->currentAccessToken();
        if ($token) {
            $abilities = is_array($token->abilities ?? null) ? $token->abilities : [];
            $restrictedByToken = !in_array('*', $abilities, true);

            if ($restrictedByToken) {
                foreach (explode('|', $permissions) as $permission) {
                    if ($user->tokenCan(trim($permission))) {
                        return $next($request);
                    }
                }

                return response()->json(['message' => 'You do not have permission to perform this action.'], 403);
            }
        }

        foreach (explode('|', $permissions) as $permission) {
            if ($user->hasSellerPermission(trim($permission))) {
                return $next($request);
            }
        }

        return response()->json(['message' => 'You do not have permission to perform this action.'], 403);
    }
}