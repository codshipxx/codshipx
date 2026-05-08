<?php

namespace App\Http\Middleware;

use App\Support\CxRequestContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCxProfileCompleted
{
    public function handle(Request $request, Closure $next): Response
    {
        $customer = CxRequestContext::customer($request);

        if (!$customer) {
            return response()->json(['message' => 'Unauthorized CX session'], 401);
        }

        if (!$customer->profile_completed) {
            return response()->json([
                'message' => 'Complete CX registration profile before accessing this feature.',
                'next_step' => 'profile_completion',
            ], 403);
        }

        return $next($request);
    }
}
