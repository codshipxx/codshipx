<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CourierCompany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CourierCompanyController extends Controller
{
    public function index(): JsonResponse
    {
        CourierCompany::ensureSeeded();

        $rows = CourierCompany::query()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'is_active', 'sort_order', 'created_at', 'updated_at']);

        return response()->json($rows);
    }

    public function store(Request $request): JsonResponse
    {
        CourierCompany::ensureTableReady();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:courier_companies,name'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $data['is_active'] = (bool) ($data['is_active'] ?? true);
        $data['sort_order'] = (int) ($data['sort_order'] ?? 0);

        $row = CourierCompany::query()->create($data);

        return response()->json($row, 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        CourierCompany::ensureTableReady();

        $row = CourierCompany::query()->findOrFail($id);
        $oldName = $row->name;

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255', Rule::unique('courier_companies', 'name')->ignore($row->id)],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $row->update($data);
        CourierCompany::renameReferences($oldName, $row->name);

        return response()->json($row->fresh());
    }

    public function destroy(int $id): JsonResponse
    {
        CourierCompany::ensureTableReady();
        $row = CourierCompany::query()->findOrFail($id);
        $row->delete();

        return response()->json(['message' => 'Courier deleted.']);
    }
}
