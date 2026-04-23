<?php
namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NoteController extends Controller
{
    public function index(Request $request)
    {
        $rows = DB::table('notes')
            ->where('seller_id', $request->user()->id)
            ->orderByDesc('id')
            ->paginate(50);
        return response()->json($rows);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'note'          => 'required|string',
            'reminder_date' => 'nullable|date',
            'order_code'    => 'nullable|string|max:50',
        ]);
        $data['seller_id']  = $request->user()->id;
        $data['created_at'] = $data['updated_at'] = now();
        $id = DB::table('notes')->insertGetId($data);
        return response()->json(DB::table('notes')->find($id), 201);
    }

    public function update(Request $request, $id)
    {
        $note = DB::table('notes')->where('id', $id)->where('seller_id', $request->user()->id)->first();
        if (!$note) return response()->json(['message' => 'Not found'], 404);
        $data = $request->validate([
            'note'          => 'required|string',
            'reminder_date' => 'nullable|date',
            'order_code'    => 'nullable|string|max:50',
        ]);
        $data['updated_at'] = now();
        DB::table('notes')->where('id', $id)->update($data);
        return response()->json(DB::table('notes')->find($id));
    }

    public function destroy(Request $request, $id)
    {
        DB::table('notes')->where('id', $id)->where('seller_id', $request->user()->id)->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
