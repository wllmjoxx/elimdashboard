<?php

namespace App\Modules\ActivityLog\Events;

use Illuminate\Http\Request;

/** Someone asked for an address this site never has, to look for a way in. */
class ProbeSeen
{
    public function __construct(public readonly Request $request) {}
}
