<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class CreditAssignedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public int $amount,
        public int $newBalance
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Credits Added to Your Account – DeliverLK');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.credit_assigned');
    }
}
