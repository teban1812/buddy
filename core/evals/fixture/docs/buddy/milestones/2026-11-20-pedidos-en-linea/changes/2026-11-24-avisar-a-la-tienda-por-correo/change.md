---
schema: buddy/slice@1
id: avisar-a-la-tienda-por-correo
title: Avisar a la tienda de cada pedido por correo
kind: feat
status: delivered
rank: 2000
created: 2026-11-24T10:00:00Z
updated: 2026-11-30T16:00:00Z
request: "que la tienda se entere al momento de cada pedido"
criteria:
  - id: AC1
    text: La tienda recibe un correo con el pedido en menos de un minuto.
excludes:
  - id: X1
    text: Avisos por mensaje al teléfono.
howto:
  - criterion: AC1
    steps: Haz un pedido de prueba desde el teléfono
    expect: En menos de un minuto llega a la tienda un correo con ese pedido
---
# Avisar a la tienda de cada pedido por correo

## Steps
- [x] 1. Enviar el correo a la tienda al guardar el pedido
- [x] 2. Si el correo falla, la tienda lo ve en la lista del día
