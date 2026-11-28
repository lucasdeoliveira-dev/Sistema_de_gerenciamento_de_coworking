ALTER TABLE reservas
    ADD COLUMN motivo_rejeicao VARCHAR(500);

ALTER TABLE reservas
    ADD CONSTRAINT ck_reservas_motivo_rejeicao
    CHECK (
        motivo_rejeicao IS NULL
        OR length(btrim(motivo_rejeicao)) BETWEEN 3 AND 500
    );
