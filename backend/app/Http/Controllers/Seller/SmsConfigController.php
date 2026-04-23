<?php
namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SmsConfigController extends Controller
{
    private const STATUS_CODES = [
        'Dispatch to Deliver', 'Delivered', 'Return to Seller', 'Failed Delivery',
        'Out for Delivery', 'Pickup', 'Order Confirmed', 'Cancelled',
    ];

    public function index(Request $request)
    {
        $rows = DB::table('sms_configs')
            ->where('seller_id', $request->user()->id)
            ->orderByDesc('id')
            ->get();
        return response()->json($rows);
    }

    public function statusCodes()
    {
        return response()->json(self::STATUS_CODES);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'store_id'    => 'nullable|integer',
            'status_code' => 'required|string|max:60',
            'content'     => 'required|string',
            'status'      => 'required|in:Active,Inactive',
        ]);
        $data['seller_id']  = $request->user()->id;
        $data['created_at'] = $data['updated_at'] = now();
        $id = DB::table('sms_configs')->insertGetId($data);
        return response()->json(DB::table('sms_configs')->find($id), 201);
    }

    public function update(Request $request, $id)
    {
        $cfg = DB::table('sms_configs')->where('id', $id)->where('seller_id', $request->user()->id)->first();
        if (!$cfg) return response()->json(['message' => 'Not found'], 404);
        $data = $request->validate([
            'store_id'    => 'nullable|integer',
            'status_code' => 'required|string|max:60',
            'content'     => 'required|string',
            'status'      => 'required|in:Active,Inactive',
        ]);
        $data['updated_at'] = now();
        DB::table('sms_configs')->where('id', $id)->update($data);
        return response()->json(DB::table('sms_configs')->find($id));
    }

    public function destroy(Request $request, $id)
    {
        DB::table('sms_configs')->where('id', $id)->where('seller_id', $request->user()->id)->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
