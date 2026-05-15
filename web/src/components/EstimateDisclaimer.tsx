"use client";

import { useState } from "react";

/**
 * Disclaimer sobre el sesgo conocido del motor PV local frente a PVGIS server-side
 * (+13% CDMX/Mérida, +33% Tijuana). Mientras la revisión del experto humano (P0.3)
 * sigue activa, se muestra en todas las vistas de resultados con un formato sutil
 * que no asusta al usuario pero deja la incertidumbre explícita.
 *
 * Cuando P0.3 cierre y se elija un motor de producción, este componente se
 * actualiza con la diferencia residual o se retira.
 */
export function EstimateDisclaimer() {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-md border border-amber-300 bg-amber-50/60 text-xs text-amber-900">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
      >
        <span className="flex items-center gap-2">
          <span aria-hidden className="text-base leading-none">⚠</span>
          <span>
            Estimación preliminar — diferencia esperada{" "}
            <strong className="font-semibold">+13% a +33%</strong> vs PVGIS server-side
          </span>
        </span>
        <span aria-hidden className="text-amber-700">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-amber-300/70 px-3 py-3 leading-relaxed">
          <p>
            El cálculo usa el motor <code className="font-mono">pvwatts_chain</code>{" "}
            local basado en <code className="font-mono">pvlib</code> (NREL). En las tres
            ciudades de calibración encontramos un sesgo positivo frente al servicio
            server-side de PVGIS: <strong>+13% CDMX y Mérida, +33% Tijuana</strong>.
          </p>
          <p>
            La magnitud es suficiente para que recomendemos esperar al diagnóstico
            de un experto en física fotovoltaica antes de tomar decisiones de
            inversión basadas únicamente en este número. Mientras tanto, considera
            el resultado como un{" "}
            <strong>techo optimista</strong> y descuenta entre 13% y 33% para
            obtener una banda conservadora.
          </p>
          <p className="text-amber-700">
            Fuente: <code className="font-mono">.context/REVISION-MODELOS-PV.md</code>{" "}
            · Pendiente: P0.3 revisión por experto humano.
          </p>
        </div>
      )}
    </div>
  );
}
