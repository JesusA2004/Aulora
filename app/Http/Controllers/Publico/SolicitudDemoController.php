<?php

namespace App\Http\Controllers\Publico;

use App\Http\Controllers\Controller;
use App\Http\Requests\Publico\SolicitudDemoRequest;
use App\Models\SolicitudDemo;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class SolicitudDemoController extends Controller
{
    public function store(SolicitudDemoRequest $request): RedirectResponse
    {
        SolicitudDemo::query()->create($request->safe()->except('sitio_web'));

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Recibimos tu solicitud. Te contactaremos en un día hábil para agendar la demostración.']);

        return back();
    }
}
