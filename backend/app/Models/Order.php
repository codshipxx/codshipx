<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Order extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'order_number', 'waybill_number', 'seller_id',
        'customer_name', 'customer_phone', 'customer_alt_phone', 'customer_phone_2',
        'customer_address', 'customer_city', 'customer_district', 'customer_postal_code',
        'product_name', 'product_description', 'quantity', 'remarks',
        'cod_amount', 'delivery_charge', 'actual_delivery_charge', 'return_charges',
        'payment_type', 'payment_status', 'weight', 'declared_value', 'special_instructions',
        'courier_waybill_id', 'courier_tracking_url', 'courier_name',
        'deliver_id', 'dispatch_remarks', 'deliver_name', 'lead_source', 'seller_note',
        'status', 'order_status_extended', 'is_fake', 'is_draft', 'is_bulk', 'admin_note',
        'dispatched_at', 'delivered_at', 'returned_at', 'exchange_at',
        'payment_slip_path', 'discount_cod_remark',
    ];

    protected $casts = [
        'cod_amount'              => 'decimal:2',
        'delivery_charge'         => 'decimal:2',
        'actual_delivery_charge'  => 'decimal:2',
        'return_charges'          => 'decimal:2',
        'declared_value'          => 'decimal:2',
        'weight'                  => 'decimal:2',
        'is_fake'                 => 'boolean',
        'is_draft'                => 'boolean',
        'is_bulk'                 => 'boolean',
        'dispatched_at'           => 'datetime',
        'delivered_at'            => 'datetime',
        'returned_at'             => 'datetime',
        'exchange_at'             => 'datetime',
    ];

    // ── Relationships ───────────────────────────────────────────

    public function seller()
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function waybill()
    {
        return $this->hasOne(Waybill::class);
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function statusLogs()
    {
        return $this->hasMany(OrderStatusLog::class)->orderBy('created_at', 'desc');
    }

    // ── Static Helpers ──────────────────────────────────────────

    public static function generateOrderNumber(): string
    {
        $prefix = 'COD';
        $year   = date('Y');
        $count  = static::whereYear('created_at', $year)->count() + 1;
        return sprintf('%s-%s-%06d', $prefix, $year, $count);
    }

    // ── Scopes ──────────────────────────────────────────────────

    public function scopeForSeller($query, int $sellerId)
    {
        return $query->where('seller_id', $sellerId);
    }

    public function scopeByStatus($query, string $status, $or = false)
    {
        // Map extended status keys
        $map = [
            'draft'            => fn($q) => $q->where('is_draft', true),
            'new'              => fn($q) => $q->where('status', 'pending')->where('is_draft', false),
            'dispatched'       => fn($q) => $q->where('status', 'dispatched'),
            'ongoing'          => fn($q) => $q->whereIn('status', ['in_transit', 'out_for_delivery']),
            'returned'         => fn($q) => $q->where('status', 'returned')->where('order_status_extended', '!=', 'return_received'),
            'return_received'  => fn($q) => $q->where('order_status_extended', 'return_received'),
            'exchange'         => fn($q) => $q->where('order_status_extended', 'exchange'),
            'delivered'        => fn($q) => $q->where('status', 'delivered'),
            'cancelled'        => fn($q) => $q->where('status', 'cancelled'),
        ];
        if (isset($map[$status])) {
            if ($or) {
                return $map[$status]($query->orWhere(function($q2) use ($map, $status) { $map[$status]($q2); }));
            }
            return $map[$status]($query);
        }
        if ($or) {
            return $query->orWhere('status', $status);
        }
        return $query->where('status', $status);
    }

    public function scopeToday($query)
    {
        return $query->whereDate('created_at', today());
    }

    public function isDelivered(): bool { return $this->status === 'delivered'; }
    public function isReturned(): bool  { return $this->status === 'returned'; }
    public function isDraft(): bool     { return (bool) $this->is_draft; }
}
