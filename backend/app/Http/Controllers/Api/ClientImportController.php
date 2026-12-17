<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CustomerImportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/** Admin: import a customer export (.xlsx/.csv) as guest clients. Same code path as `clients:import`. */
class ClientImportController extends Controller
{
    public function __construct(protected CustomerImportService $importer) {}

    /** multipart: file, dry_run (bool) — a dry run returns the exact preview and saves nothing. */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'extensions:xlsx,csv,txt', 'max:10240'],
            'dry_run' => ['sometimes', 'boolean'],
        ]);

        $file = $request->file('file');

        try {
            $result = $this->importer->import(
                $file->getRealPath(),
                $file->getClientOriginalExtension(),
                $request->boolean('dry_run'),
            );
        } catch (InvalidArgumentException $e) {
            throw ValidationException::withMessages(['file' => $e->getMessage()]);
        }

        return response()->json(['data' => $result]);
    }
}
