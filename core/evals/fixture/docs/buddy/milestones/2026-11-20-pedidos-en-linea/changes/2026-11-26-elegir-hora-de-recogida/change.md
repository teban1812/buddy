---
schema: buddy/slice@1
id: elegir-hora-de-recogida
title: Elegir la hora de recogida
kind: feat
status: building
rank: 3000
created: 2026-11-26T10:00:00Z
updated: 2026-12-01T18:00:00Z
request: "que el cliente diga a qué hora pasa"
criteria:
  - id: AC1
    text: El cliente elige una hora de recogida dentro del horario de la tienda, en tramos de media hora.
excludes:
  - id: X1
    text: Limitar cuántos pedidos caben en cada tramo.
---
# Elegir la hora de recogida

## Steps
- [x] 1. Mostrar los tramos de media hora del horario
- [ ] 2. Guardar la hora elegida con el pedido
- [ ] 3. Mostrar la hora en el correo y en la lista del día
