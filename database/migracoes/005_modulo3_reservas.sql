CREATE TABLE reservas (
    id             UUID          NOT NULL DEFAULT gen_random_uuid(),
    espaco_id      UUID          NOT NULL,
    solicitante_id UUID          NOT NULL,
    inicio_em      TIMESTAMPTZ   NOT NULL,
    fim_em         TIMESTAMPTZ   NOT NULL,
    finalidade     VARCHAR(500)  NOT NULL,
    status         VARCHAR(20)   NOT NULL DEFAULT 'PENDENTE',
    criado_em      TIMESTAMPTZ   NOT NULL DEFAULT clock_timestamp(),
    atualizado_em  TIMESTAMPTZ   NOT NULL DEFAULT clock_timestamp(),
    criado_por     UUID,
    atualizado_por UUID,

    CONSTRAINT pk_reservas                 PRIMARY KEY (id),
    CONSTRAINT fk_reservas_espaco          FOREIGN KEY (espaco_id)      REFERENCES espacos (id),
    CONSTRAINT fk_reservas_solicitante     FOREIGN KEY (solicitante_id) REFERENCES usuarios (id),
    CONSTRAINT fk_reservas_criado_por      FOREIGN KEY (criado_por)     REFERENCES usuarios (id),
    CONSTRAINT fk_reservas_atualizado_por  FOREIGN KEY (atualizado_por) REFERENCES usuarios (id),
    CONSTRAINT ck_reservas_periodo         CHECK (fim_em > inicio_em),
    CONSTRAINT ck_reservas_finalidade      CHECK (length(btrim(finalidade)) >= 3),
    CONSTRAINT ck_reservas_status          CHECK (status IN ('PENDENTE', 'APROVADA', 'REJEITADA', 'CANCELADA'))
);

CREATE INDEX ix_reservas_espaco_periodo ON reservas (espaco_id, inicio_em, fim_em);
CREATE INDEX ix_reservas_solicitante_criado ON reservas (solicitante_id, criado_em DESC);
CREATE INDEX ix_reservas_status ON reservas (status, inicio_em);

CREATE TRIGGER trg_reservas_controle
    BEFORE INSERT OR UPDATE ON reservas
    FOR EACH ROW EXECUTE FUNCTION fn_set_controle();

CREATE TRIGGER trg_reservas_auditoria
    AFTER INSERT OR UPDATE OR DELETE ON reservas
    FOR EACH ROW EXECUTE FUNCTION auditoria.fn_registrar_alteracao();
