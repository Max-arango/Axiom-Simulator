task_id: TASK-003
iteration: 1
from_agent: orchestrator
to_agent: builder
status: REQUEST_CHANGES
summary: "FIX-001: prop no pasada/opcional, efecto sin clamp y tests tautológicos sin importar producción."
work_completed:
  - "Se verificó call site, efecto, diff e imports del test."
  - "Se devolvió a la misma sesión Builder con instrucciones concretas."
files_changed: []
tests:
  command: "Inspección de diff/código/test"
  result: FAIL
  evidence: "ThermalCanvas :386-394 sin onCanvasClick; :338/:369 currentTimeIndex; test solo importa heat2d/types y redefine el algoritmo."
findings: [FINDING-001]
blockers:
  - "No hay prueba real del comportamiento de producción ni callback conectado."
recommendation: "Rehacer solo esos puntos; QA posterior, sin avanzar P0-02."
next_action: "Esperar FIX-001 y repetir cierre."
