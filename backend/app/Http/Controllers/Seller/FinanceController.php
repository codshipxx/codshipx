<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\GeneralPayment;
use App\Models\MarketingExpense;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FinanceController extends Controller
{
    /* ─────────────────────────── EXPENSES ─────────────────────────── */

    public function expensesList(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = Expense::where('seller_id', $seller->id);
        if ($request->from_date) $q->whereDate('expense_date', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('expense_date', '<=', $request->to_date);
        if ($request->category)  $q->where('category', $request->category);
        return response()->json($q->orderByDesc('expense_date')->orderByDesc('id')->get());
    }

    public function expenseStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'category'     => 'required|string|max:200',
            'expense_date' => 'required|date',
            'amount'       => 'required|numeric|min:0',
            'description'  => 'nullable|string|max:1000',
        ]);
        $expense = Expense::create(array_merge($data, ['seller_id' => $request->user()->id]));
        return response()->json($expense, 201);
    }

    public function expenseUpdate(Request $request, int $id): JsonResponse
    {
        $expense = Expense::where('seller_id', $request->user()->id)->findOrFail($id);
        $data = $request->validate([
            'category'     => 'sometimes|string|max:200',
            'expense_date' => 'sometimes|date',
            'amount'       => 'sometimes|numeric|min:0',
            'description'  => 'nullable|string|max:1000',
        ]);
        $expense->update($data);
        return response()->json($expense);
    }

    public function expenseDestroy(Request $request, int $id): JsonResponse
    {
        Expense::where('seller_id', $request->user()->id)->findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /* ─────────────────────────── COD PAYMENTS ─────────────────────── */

    public function codReceived(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = Order::where('seller_id', $seller->id)
            ->where('status', 'delivered')
            ->where('payment_status', 'paid');
        if ($request->from_date) $q->whereDate('delivered_at', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('delivered_at', '<=', $request->to_date);
        if ($request->waybill)   $q->where('waybill_number', 'like', "%{$request->waybill}%");
        if ($request->order_number) $q->where('order_number', 'like', "%{$request->order_number}%");
        if ($request->customer_name) $q->where('customer_name', 'like', "%{$request->customer_name}%");
        $orders = $q->orderByDesc('delivered_at')->paginate($request->per_page ?? 10);
        return response()->json($orders);
    }

    public function codPending(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = Order::where('seller_id', $seller->id)
            ->where('status', 'delivered')
            ->where(fn($qq) => $qq->where('payment_status', 'not_paid')->orWhereNull('payment_status'));
        if ($request->from_date)  $q->whereDate('delivered_at', '>=', $request->from_date);
        if ($request->to_date)    $q->whereDate('delivered_at', '<=', $request->to_date);
        if ($request->waybill)    $q->where('waybill_number', 'like', "%{$request->waybill}%");
        if ($request->order_number) $q->where('order_number', 'like', "%{$request->order_number}%");
        $orders = $q->orderByDesc('delivered_at')->paginate($request->per_page ?? 10);
        return response()->json($orders);
    }

    public function markCodPaid(Request $request, int $id): JsonResponse
    {
        $order = Order::where('seller_id', $request->user()->id)->findOrFail($id);
        $order->update(['payment_status' => 'paid']);
        return response()->json(['message' => 'Marked as paid']);
    }

    public function markCodUnpaid(Request $request, int $id): JsonResponse
    {
        $order = Order::where('seller_id', $request->user()->id)->findOrFail($id);
        $order->update(['payment_status' => 'not_paid']);
        return response()->json(['message' => 'Marked as not paid']);
    }

    /* ─────────────────────────── GENERAL PAYMENTS ─────────────────── */

    public function generalPaymentsList(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = GeneralPayment::where('seller_id', $seller->id);
        if ($request->from_date)    $q->whereDate('payment_date', '>=', $request->from_date);
        if ($request->to_date)      $q->whereDate('payment_date', '<=', $request->to_date);
        if ($request->deliver_name) $q->where('deliver_name', 'like', "%{$request->deliver_name}%");
        return response()->json($q->orderByDesc('payment_date')->orderByDesc('id')->get());
    }

    public function generalPaymentStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'deliver_name'  => 'nullable|string|max:200',
            'payment_date'  => 'required|date',
            'amount'        => 'required|numeric|min:0',
            'description'   => 'nullable|string|max:1000',
        ]);
        $payment = GeneralPayment::create(array_merge($data, ['seller_id' => $request->user()->id]));
        return response()->json($payment, 201);
    }

    public function generalPaymentDestroy(Request $request, int $id): JsonResponse
    {
        GeneralPayment::where('seller_id', $request->user()->id)->findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /* ─────────────────────────── MARKETING EXPENSES ───────────────── */

    public function marketingList(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = MarketingExpense::where('seller_id', $seller->id)->with('product:id,name');
        if ($request->from_date)     $q->whereDate('expense_date', '>=', $request->from_date);
        if ($request->to_date)       $q->whereDate('expense_date', '<=', $request->to_date);
        if ($request->product_id)    $q->where('product_id', $request->product_id);
        if ($request->expenses_type) $q->where('expenses_type', $request->expenses_type);
        return response()->json($q->orderByDesc('expense_date')->orderByDesc('id')->get());
    }

    public function marketingStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'product_id'    => 'nullable|integer|exists:products,id',
            'expense_date'  => 'required|date',
            'expenses_type' => 'nullable|string|max:100',
            'description'   => 'nullable|string|max:1000',
            'amount'        => 'required|numeric|min:0',
        ]);
        $expense = MarketingExpense::create(array_merge($data, ['seller_id' => $request->user()->id]));
        $expense->load('product:id,name');
        return response()->json($expense, 201);
    }

    public function marketingDestroy(Request $request, int $id): JsonResponse
    {
        MarketingExpense::where('seller_id', $request->user()->id)->findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /* ─────────────────────────── COURIERS LIST ─────────────────────── */

    public function couriersList(Request $request): JsonResponse
    {
        $couriers = [
            'Koombiyo Delivery', 'EzBiz', 'Domex Courier', 'Citypack Courier',
            'Parcel.lk Courier', 'GTV Express', 'Caylonex courier service',
            'TransExpress Lanka', 'Royal Express', 'Fardar Express Domestic (PVT) LTD',
            'SL Post Courier', 'Pronto Lanka (Pvt) Ltd', 'Curtis Lanka Courier Services (Pvt) Ltd',
            'Prompt Xpress', 'Caylonex.lk', 'Personal Deliver', 'Ceylon Express',
            'MK Xpress', 'Fardar Express Domestic (PVT) LTD - New Api',
        ];
        // Also get any distinct deliver names from orders
        $fromOrders = Order::where('seller_id', $request->user()->id)
            ->whereNotNull('deliver_name')
            ->distinct()->pluck('deliver_name')->toArray();
        $merged = array_unique(array_merge($couriers, $fromOrders));
        sort($merged);
        return response()->json($merged);
    }
}
