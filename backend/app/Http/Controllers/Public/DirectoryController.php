<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\VerifiedDirectory;
use Illuminate\Http\Request;

class DirectoryController extends Controller
{
    /**
     * Public listing of verified sellers.
     */
    public function index(Request $request)
    {
        $listings = VerifiedDirectory::with([
            'user:id,name,business_name,district',
            'user.badge:id,user_id,level',
            'user.score:id,user_id,delivery_rate,score,total_orders,rating',
        ])
        ->visible()
        ->when($request->search, fn ($q) => $q
            ->where('display_name', 'like', "%{$request->search}%")
            ->orWhere('category', 'like', "%{$request->search}%")
            ->orWhereHas('user', fn ($s) => $s
                ->where('name', 'like', "%{$request->search}%")
                ->orWhere('business_name', 'like', "%{$request->search}%")))
        ->when($request->category, fn ($q) => $q->where('category', 'like', "%{$request->category}%"))
        ->latest()
        ->paginate(18);

        $listings->getCollection()->transform(function ($item) {
            return [
                'id'            => $item->id,
                'seller_name'   => $item->user->name ?? '',
                'business_name' => $item->display_name ?: ($item->user->business_name ?? $item->user->name ?? ''),
                'category'      => $item->category,
                'description'   => $item->description,
                'district'      => $item->user->district ?? '',
                'badge_level'   => $item->user->badge->level ?? 'verified',
                'delivery_rate' => $item->user->score->delivery_rate ?? 0,
                'score'         => $item->user->score->score ?? 0,
                'total_orders'  => $item->user->score->total_orders ?? 0,
                'rating'        => $item->user->score->rating ?? 'good',
            ];
        });

        return response()->json($listings);
    }
}
