-- Check-in presencial: código gerado na aprovação (mostrado ao solicitante
-- como QR Code) e registro de quem confirmou a chegada e quando.
ALTER TABLE reservas
    ADD COLUMN codigo_checkin VARCHAR(12),
    ADD COLUMN checkin_em     TIMESTAMPTZ,
    ADD COLUMN checkin_por    UUID;

ALTER TABLE reservas
    ADD CONSTRAINT fk_reservas_checkin_por FOREIGN KEY (checkin_por) REFERENCES usuarios (id),
    ADD CONSTRAINT ck_reservas_codigo_checkin CHECK (codigo_checkin IS NULL OR codigo_checkin ~ '^[A-Z2-9]{8}$'),
    ADD CONSTRAINT ck_reservas_checkin CHECK (
        (checkin_em IS NULL AND checkin_por IS NULL)
        OR (checkin_em IS NOT NULL AND checkin_por IS NOT NULL AND status = 'APROVADA')
    );

CREATE UNIQUE INDEX uq_reservas_codigo_checkin ON reservas (codigo_checkin) WHERE codigo_checkin IS NOT NULL;
