<?php

namespace App\Enums;

enum TipoConcepto: string
{
    case Colegiatura = 'colegiatura';
    case Inscripcion = 'inscripcion';
    case Reinscripcion = 'reinscripcion';
    case Material = 'material';
    case Servicio = 'servicio';
    case Otro = 'otro';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Colegiatura => 'Colegiatura',
            self::Inscripcion => 'Inscripción',
            self::Reinscripcion => 'Reinscripción',
            self::Material => 'Material y uniformes',
            self::Servicio => 'Servicio adicional',
            self::Otro => 'Otro',
        };
    }

    /**
     * @return list<array{valor: string, etiqueta: string}>
     */
    public static function opciones(): array
    {
        return array_map(fn (self $e): array => ['valor' => $e->value, 'etiqueta' => $e->etiqueta()], self::cases());
    }
}
