<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $seller = $request->user();
        $query  = Product::where('seller_id', $seller->id);

        if ($request->search) {
            $query->where(function ($q) use ($request) {
                $q->where('name', 'like', "%{$request->search}%")
                  ->orWhere('item_code', 'like', "%{$request->search}%");
            });
        }

        if ($request->boolean('active_only')) {
            $query->where('active', true);
        }

        $paginated = $query->orderBy('name')->paginate(50)->toArray();
        $paginated['low_stock_threshold'] = (int) config('cod.low_stock_threshold', 10);

        return response()->json($paginated);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'item_code'     => 'nullable|string|max:50',
            'name'          => 'required|string|max:200',
            'description'   => 'nullable|string|max:500',
            'quantity'      => 'required|integer|min:0',
            'selling_price' => 'required|numeric|min:0',
            'actual_price'  => 'nullable|numeric|min:0',
            'active'        => 'boolean',
        ]);

        $product = Product::create(array_merge($data, [
            'seller_id' => $request->user()->id,
            'active'    => $data['active'] ?? true,
        ]));

        return response()->json(['message' => 'Product added.', 'product' => $product], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $product = Product::where('seller_id', $request->user()->id)->findOrFail($id);

        $data = $request->validate([
            'item_code'     => 'nullable|string|max:50',
            'name'          => 'required|string|max:200',
            'description'   => 'nullable|string|max:500',
            'quantity'      => 'required|integer|min:0',
            'selling_price' => 'required|numeric|min:0',
            'actual_price'  => 'nullable|numeric|min:0',
            'active'        => 'boolean',
        ]);

        $product->update($data);

        return response()->json(['message' => 'Product updated.', 'product' => $product]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $product = Product::where('seller_id', $request->user()->id)->findOrFail($id);
        $product->delete();

        return response()->json(['message' => 'Product deleted.']);
    }
}
