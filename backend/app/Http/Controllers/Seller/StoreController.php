<?php
namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class StoreController extends Controller
{
    public function index(Request $request)
    {
        $rows = DB::table('stores')
            ->where('seller_id', $request->user()->id)
            ->orderByDesc('id')
            ->get();
        return response()->json($rows);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'store_name'          => 'required|string|max:255',
            'contact_first_name'  => 'nullable|string|max:100',
            'contact_last_name'   => 'nullable|string|max:100',
            'email'               => 'nullable|email|max:150',
            'mobile'              => 'nullable|string|max:20',
            'return_address'      => 'nullable|string|max:255',
            'status'              => 'nullable|string|max:20',
            'start_order_number'  => 'nullable|string|max:30',
        ]);
        $data['seller_id']  = $request->user()->id;
        $data['status']     = $data['status'] ?? 'Active';
        $data['created_at'] = $data['updated_at'] = now();

        if ($request->hasFile('logo')) {
            $path = $request->file('logo')->store('store-logos', 'public');
            $data['logo'] = Storage::url($path);
        }

        $id = DB::table('stores')->insertGetId($data);
        return response()->json(DB::table('stores')->find($id), 201);
    }

    public function update(Request $request, $id)
    {
        $store = DB::table('stores')->where('id', $id)->where('seller_id', $request->user()->id)->first();
        if (!$store) return response()->json(['message' => 'Not found'], 404);

        $data = $request->validate([
            'store_name'          => 'required|string|max:255',
            'contact_first_name'  => 'nullable|string|max:100',
            'contact_last_name'   => 'nullable|string|max:100',
            'email'               => 'nullable|email|max:150',
            'mobile'              => 'nullable|string|max:20',
            'return_address'      => 'nullable|string|max:255',
            'status'              => 'nullable|string|max:20',
            'start_order_number'  => 'nullable|string|max:30',
        ]);
        $data['updated_at'] = now();

        if ($request->hasFile('logo')) {
            $path = $request->file('logo')->store('store-logos', 'public');
            $data['logo'] = Storage::url($path);
        }

        DB::table('stores')->where('id', $id)->update($data);
        return response()->json(DB::table('stores')->find($id));
    }
}
