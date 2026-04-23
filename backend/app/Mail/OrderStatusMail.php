<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderStatusMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Order $order,
        public string $newStatus,
        public string $note = ''
    ) {}

    public function envelope(): Envelope
    {
        $statusLabel = ucwords(str_replace('_', ' ', $this->newStatus));
        return new Envelope(subject: "Order #{$this->order->order_number} — Status: {$statusLabel}");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.order_status');
    }
}
