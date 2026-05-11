<?php
namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\CourierCompany;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WaybillRangeController extends Controller
{
    public function index(Request $request)
    {
        $q = DB::table('waybill_ranges')
            ->leftJoin('stores', 'waybill_ranges.store_id', '=', 'stores.id')
            ->where('waybill_ranges.seller_id', $request->user()->id)
            ->select('waybill_ranges.*', 'stores.store_name');

        if ($request->deliver_company) $q->where('deliver_company', $request->deliver_company);
        if ($request->store_id)        $q->where('waybill_ranges.store_id', $request->store_id);
        if ($request->status)          $q->where('waybill_ranges.status', $request->status);

        $rows = $q->orderByDesc('waybill_ranges.id')->get();
        return response()->json($rows);
    }

    public function couriers()
    {
        return response()->json(CourierCompany::activeNames());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'store_id'        => 'nullable|integer',
            'deliver_company' => 'required|string|max:255',
            'waybill_start'   => 'required|string|max:30',
            'waybill_end'     => 'required|string|max:30',
            'status'          => 'nullable|in:Active,Inactive',
        ]);
        $data['seller_id']  = $request->user()->id;
        $data['status']     = $data['status'] ?? 'Active';
        $data['created_at'] = $data['updated_at'] = now();
        $id = DB::table('waybill_ranges')->insertGetId($data);
        return response()->json(DB::table('waybill_ranges')->find($id), 201);
    }

    public function update(Request $request, $id)
    {
        $range = DB::table('waybill_ranges')->where('id', $id)->where('seller_id', $request->user()->id)->first();
        if (!$range) return response()->json(['message' => 'Not found'], 404);
        $data = $request->validate([
            'store_id'        => 'nullable|integer',
            'deliver_company' => 'required|string|max:255',
            'waybill_start'   => 'required|string|max:30',
            'waybill_end'     => 'required|string|max:30',
            'status'          => 'nullable|in:Active,Inactive',
        ]);
        $data['updated_at'] = now();
        DB::table('waybill_ranges')->where('id', $id)->update($data);
        return response()->json(DB::table('waybill_ranges')->find($id));
    }

    public function destroy(Request $request, $id)
    {
        DB::table('waybill_ranges')->where('id', $id)->where('seller_id', $request->user()->id)->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
