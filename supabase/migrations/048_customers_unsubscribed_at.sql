-- Agrega fecha de baja del newsletter a la tabla de clientes.
-- NULL = sigue recibiendo novedades; con valor = se dio de baja.
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS unsubscribed_at TIMESTAMPTZ;
