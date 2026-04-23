<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\Grn;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class GrnController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $seller = $request->user();
        $grns = Grn::where('seller_id', $seller->id)
            ->with('product:id,name,item_code')
            ->when($request->date, fn($q) => $q->whereDate('grn_date', $request->date))
            ->orderByDesc('created_at')
            ->paginate(20);

        return response()->json($grns);
    }

    public function today(Request $request): JsonResponse
    {
        $seller = $request->user();
        $grns = Grn::where('seller_id', $seller->id)
            ->whereDate('grn_date', today())
            ->with('product:id,name,item_code')
            ->orderByDesc('created_at')
            ->get();

        return response()->json($grns);
    }

    public function store(Request $request): JsonResponse
    {
        $seller = $request->user();

        $data = $request->validate([
            'product_id'    => 'nullable|integer|exists:products,id',
            'item_code'     => 'nullable|string|max:50',
            'grn_date'      => 'required|date',
            'selling_value' => 'required|numeric|min:0',
            'actual_value'  => 'required|numeric|min:0',
            'quantity'      => 'required|integer|min:1',
            'description'   => 'nullable|string|max:500',
        ]);

        $grn = Grn::create(array_merge($data, [
            'seller_id' => $seller->id,
            'grn_code'  => 'GRN-' . strtoupper(substr(uniqid(), -6)),
        ]));

        // Update product quantity if product_id provided
        if (!empty($data['product_id'])) {
            Product::where('id', $data['product_id'])
                ->where('seller_id', $seller->id)
                ->increment('quantity', $data['quantity']);
        }

        return response()->json(['message' => 'GRN saved.', 'grn' => $grn], 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $grn = Grn::where('seller_id', $request->user()->id)->findOrFail($id);

        // Reverse product quantity
        if ($grn->product_id) {
            Product::where('id', $grn->product_id)
                ->where('seller_id', $request->user()->id)
                ->decrement('quantity', $grn->quantity);
        }

        $grn->delete();

        return response()->json(['message' => 'GRN deleted.']);
    }
}
