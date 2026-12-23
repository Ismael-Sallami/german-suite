// Formato y baremo de cada examen según las normas del Goethe-Institut (Durchführungsbestimmungen, septiembre de 2025)
// y las hojas de evaluación de sus Übungssätze. Los textos explicativos son propios.
const half = (m) => [m, m / 2, 0];
const five = (m) => [m, m * .75, m * .5, m * .25, 0];
const a2five = [5, 3.5, 2, .5, 0];
export const MODS = { lesen: "Lesen", hoeren: "Hören", schreiben: "Schreiben", sprechen: "Sprechen" };
export const MODS_ES = { lesen: "Leer", hoeren: "Escuchar", schreiben: "Escribir", sprechen: "Hablar" };
const crit = (name, scale, help) => ({ name, scale, help });

export const SPEC = {
  a1: {
    name: "Goethe-Zertifikat A1: Start Deutsch 1", order: ["hoeren", "lesen", "schreiben", "sprechen"],
    min: { hoeren: 20, lesen: 25, schreiben: 20, sprechen: 15 }, raw: { hoeren: 15, lesen: 15, schreiben: 15, sprechen: 15 },
    pass: "60 de 100 puntos en total, habiendo hecho todas las partes.",
    schreiben: [null, [crit("Punto 1", half(3), "Se entiende y está completo"), crit("Punto 2", half(3), "Se entiende y está completo"), crit("Punto 3", half(3), "Se entiende y está completo"), crit("Forma del texto", half(1), "Saludo, despedida y fórmulas típicas")]],
    sprechen: [[crit("Presentarse", half(3), "Datos completos y comprensibles")], [crit("Preguntar", half(3), "La pregunta encaja con la tarjeta"), crit("Responder", half(3), "La respuesta encaja con la pregunta")], [crit("Pedir algo", half(3), "La petición se entiende"), crit("Reaccionar", half(3), "Aceptas o rechazas con naturalidad")]],
  },
  a2: {
    name: "Goethe-Zertifikat A2", order: ["lesen", "hoeren", "schreiben", "sprechen"],
    min: { lesen: 30, hoeren: 30, schreiben: 30, sprechen: 15 }, raw: { lesen: 20, hoeren: 20, schreiben: 20, sprechen: 25 },
    pass: "60 de 100 puntos, con al menos 45 de 75 en la parte escrita y 15 de 25 en la oral.",
    schreiben: [0, 1].map(() => [crit("Tarea", a2five, "Los tres puntos, con la extensión y el tono adecuados"), crit("Lengua", a2five, "Vocabulario, estructuras y enlaces; los errores no impiden entender")]),
    sprechen: [[crit("Tarea", five(2), "Cuatro preguntas claras y respuestas que encajan"), crit("Lengua", five(2), "Vocabulario y estructuras")], [crit("Tarea", five(4), "Cuentas algo sobre cada idea de la tarjeta"), crit("Lengua", five(4), "Vocabulario y estructuras")], [crit("Tarea", five(4), "Propones, reaccionas y llegáis a un acuerdo"), crit("Lengua", five(4), "Vocabulario y estructuras"), crit("Pronunciación (todo el examen)", a2five, "Se te entiende sin esfuerzo")]],
  },
  b1: {
    name: "Goethe-Zertifikat B1", order: ["lesen", "hoeren", "schreiben", "sprechen"], modular: true,
    min: { lesen: 65, hoeren: 40, schreiben: 60, sprechen: 15 }, raw: { lesen: 30, hoeren: 30, schreiben: 100, sprechen: 100 },
    pass: "60 de 100 puntos en cada módulo. Los módulos se aprueban por separado.",
    schreiben: [10, 10, 4].map((m) => [crit("Tarea", five(m), "Contenido completo, extensión y registro"), crit("Coherencia", five(m), "Orden y conectores"), crit("Vocabulario", five(m === 4 ? 6 : m), "Variado y preciso"), crit("Estructuras", five(m === 4 ? 6 : m), "Gramática y ortografía")]),
    sprechen: [[crit("Tarea", five(8), "Todos los puntos del plan"), crit("Interacción", five(4), "Reaccionas y propones"), crit("Vocabulario", five(8), "Variado y con el registro adecuado"), crit("Estructuras", five(8), "Gramática")], [crit("Tarea", five(12), "Las cinco diapositivas"), crit("Coherencia", five(4), "Hilo claro y conectores"), crit("Vocabulario", five(12), "Variado"), crit("Estructuras", five(12), "Gramática")], [crit("Tarea", five(16), "Comentas, preguntas y respondes"), crit("Pronunciación (todo el examen)", five(16), "Melodía, acento y sonidos")]],
  },
};
/** Puntos de un módulo sobre su máximo oficial (25 en A1 y A2, 100 en B1). */
export function modulePoints(level, mod, raw) {
  if (level === "a1") return raw * 1.66;
  if (level === "a2") return mod === "sprechen" ? Math.round(raw) : raw * 1.25;
  return mod === "lesen" || mod === "hoeren" ? Math.round(raw * 10 / 3) : Math.round(raw);
}
export function verdict(level, raws) {
  const p = Object.fromEntries(SPEC[level].order.map((m) => [m, modulePoints(level, m, raws[m] || 0)]));
  if (level === "b1") return { p, pass: Object.values(p).every((x) => x >= 60), total: null };
  const total = Math.round(Object.values(p).reduce((a, b) => a + b, 0));
  const written = p.lesen + p.hoeren + p.schreiben;
  return { p, total, pass: total >= 60 && (level === "a1" || (written >= 45 && p.sprechen >= 15)) };
}
