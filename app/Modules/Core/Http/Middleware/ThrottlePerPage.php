<?php

namespace App\Modules\Core\Http\Middleware;

use Illuminate\Routing\Middleware\ThrottleRequests;

/**
 * "throttle:6,1" counts every such route of a person together: the bell and
 * the statistics ask by themselves all the time, so a button with a low
 * limit would be refused after looking around for a minute. Here each page
 * has its own count. Named limiters (throttle:login) are not changed.
 */
class ThrottlePerPage extends ThrottleRequests
{
    protected function resolveRequestSignature($request)
    {
        return sha1(parent::resolveRequestSignature($request).'|'.$request->method().'|'.$request->route()?->uri());
    }
}
