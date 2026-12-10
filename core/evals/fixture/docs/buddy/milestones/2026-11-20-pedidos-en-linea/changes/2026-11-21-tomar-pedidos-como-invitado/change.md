---
schema: buddy/slice@1
id: tomar-pedidos-como-invitado
title: Tomar pedidos como invitado
kind: feat
status: accepted
rank: 1000
created: 2026-11-21T10:00:00Z
updated: 2026-11-23T17:00:00Z
request: "que pidan sin cuenta, con su nombre, teléfono y correo"
criteria:
  - id: AC1
    text: Un cliente hace su pedido sin cuenta y recibe por correo el enlace a su pedido.
excludes:
  - id: X1
    text: Cuentas de cliente.
---
# Tomar pedidos como invitado

## Steps
- [x] 1. Formulario del pedido
- [x] 2. Correo con el enlace al pedido
