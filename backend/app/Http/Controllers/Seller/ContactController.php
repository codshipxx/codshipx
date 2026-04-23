<?php
namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ContactController extends Controller
{
    public function index(Request $request)
    {
        $q = DB::table('contacts')->where('seller_id', $request->user()->id);
        if ($request->contact_name) $q->where('contact_name', 'like', "%{$request->contact_name}%");
        if ($request->phone1)       $q->where('phone1', 'like', "%{$request->phone1}%");
        if ($request->phone2)       $q->where('phone2', 'like', "%{$request->phone2}%");
        if ($request->email)        $q->where('email', 'like', "%{$request->email}%");
        if ($request->remarks)      $q->where('remarks', 'like', "%{$request->remarks}%");
        $rows = $q->orderByDesc('id')->paginate(50);
        return response()->json($rows);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'contact_name' => 'required|string|max:255',
            'phone1'       => 'nullable|string|max:20',
            'phone2'       => 'nullable|string|max:20',
            'email'        => 'nullable|email|max:150',
            'address'      => 'nullable|string|max:255',
            'remarks'      => 'nullable|string',
        ]);
        $data['seller_id'] = $request->user()->id;
        $data['created_at'] = $data['updated_at'] = now();
        $id = DB::table('contacts')->insertGetId($data);
        return response()->json(DB::table('contacts')->find($id), 201);
    }

    public function update(Request $request, $id)
    {
        $contact = DB::table('contacts')->where('id', $id)->where('seller_id', $request->user()->id)->first();
        if (!$contact) return response()->json(['message' => 'Not found'], 404);
        $data = $request->validate([
            'contact_name' => 'required|string|max:255',
            'phone1'       => 'nullable|string|max:20',
            'phone2'       => 'nullable|string|max:20',
            'email'        => 'nullable|email|max:150',
            'address'      => 'nullable|string|max:255',
            'remarks'      => 'nullable|string',
        ]);
        $data['updated_at'] = now();
        DB::table('contacts')->where('id', $id)->update($data);
        return response()->json(DB::table('contacts')->find($id));
    }

    public function destroy(Request $request, $id)
    {
        DB::table('contacts')->where('id', $id)->where('seller_id', $request->user()->id)->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
