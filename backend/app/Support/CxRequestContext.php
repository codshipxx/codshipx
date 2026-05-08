<?php

namespace App\Support;

use App\Models\Customer;
use App\Models\CustomerSession;
use Illuminate\Http\Request;

class CxRequestContext
{
    public const CUSTOMER_ATTRIBUTE = 'cx_customer';
    public const SESSION_ATTRIBUTE = 'cx_session';

    public static function set(Request $request, CustomerSession $session, Customer $customer): void
    {
        $request->attributes->set(self::SESSION_ATTRIBUTE, $session);
        $request->attributes->set(self::CUSTOMER_ATTRIBUTE, $customer);
    }

    public static function customer(Request $request): ?Customer
    {
        $customer = $request->attributes->get(self::CUSTOMER_ATTRIBUTE);

        return $customer instanceof Customer ? $customer : null;
    }

    public static function session(Request $request): ?CustomerSession
    {
        $session = $request->attributes->get(self::SESSION_ATTRIBUTE);

        return $session instanceof CustomerSession ? $session : null;
    }
}
