<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class AdminPermissionMiddleware
{
    public function handle(Request $request, Closure $next, string $permissions)
    {
        $user = $request->user();

        if (!$user || !$user->isAdmin()) {
            return response()->json(['message' => 'Unauthorized. Admin access required.'], 403);
        }

        $required = array_filter(array_map('trim', explode('|', $permissions)));

        if (empty($required)) {
            return $next($request);
        }

        foreach ($required as $permission) {
            if ($user->hasAdminPermission($permission)) {
                return $next($request);
            }
        }

        return response()->json(['message' => 'Unauthorized. Insufficient permissions.'], 403);
    }
}
