<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class SellerMiddleware
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        if (!$user?->isSeller()) {
            return response()->json(['message' => 'Unauthorized. Seller access required.'], 403);
        }

        if (!$user->isSellerApproved() && !$request->is('api/seller/kyc') && !$request->is('api/seller/kyc/*')) {
            return response()->json([
                'message' => 'Your seller account is awaiting admin approval and courier credential setup.',
                'approval_required' => true,
            ], 403);
        }

        return $next($request);
    }
}
