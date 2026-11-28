ALTER TABLE espacos DISABLE TRIGGER USER;
ALTER TABLE horarios_funcionamento DISABLE TRIGGER USER;
ALTER TABLE reservas DISABLE TRIGGER USER;

ALTER TABLE espacos
    ADD COLUMN id_novo INTEGER GENERATED ALWAYS AS IDENTITY;

ALTER TABLE horarios_funcionamento
    ADD COLUMN espaco_id_novo INTEGER;

ALTER TABLE reservas
    ADD COLUMN espaco_id_novo INTEGER;

UPDATE horarios_funcionamento h
   SET espaco_id_novo = e.id_novo
  FROM espacos e
 WHERE h.espaco_id = e.id;

UPDATE reservas r
   SET espaco_id_novo = e.id_novo
  FROM espacos e
 WHERE r.espaco_id = e.id;

ALTER TABLE reservas
    DROP CONSTRAINT fk_reservas_espaco;

ALTER TABLE horarios_funcionamento
    DROP CONSTRAINT fk_horarios_espaco;

ALTER TABLE espacos
    DROP CONSTRAINT pk_espacos;

DROP INDEX uq_horarios_funcionamento_inicio;
DROP INDEX ix_reservas_espaco_periodo;

ALTER TABLE horarios_funcionamento
    DROP COLUMN espaco_id;

ALTER TABLE horarios_funcionamento
    RENAME COLUMN espaco_id_novo TO espaco_id;

ALTER TABLE horarios_funcionamento
    ALTER COLUMN espaco_id SET NOT NULL;

ALTER TABLE reservas
    DROP COLUMN espaco_id;

ALTER TABLE reservas
    RENAME COLUMN espaco_id_novo TO espaco_id;

ALTER TABLE reservas
    ALTER COLUMN espaco_id SET NOT NULL;

ALTER TABLE espacos
    DROP COLUMN id;

ALTER TABLE espacos
    RENAME COLUMN id_novo TO id;

ALTER TABLE espacos
    ADD CONSTRAINT pk_espacos PRIMARY KEY (id);

ALTER TABLE horarios_funcionamento
    ADD CONSTRAINT fk_horarios_espaco FOREIGN KEY (espaco_id) REFERENCES espacos (id);

ALTER TABLE reservas
    ADD CONSTRAINT fk_reservas_espaco FOREIGN KEY (espaco_id) REFERENCES espacos (id);

CREATE UNIQUE INDEX uq_horarios_funcionamento_inicio
    ON horarios_funcionamento (espaco_id, dia_semana, hora_inicio)
    WHERE ativo;

CREATE INDEX ix_reservas_espaco_periodo ON reservas (espaco_id, inicio_em, fim_em);

ALTER TABLE espacos ENABLE TRIGGER USER;
ALTER TABLE horarios_funcionamento ENABLE TRIGGER USER;
ALTER TABLE reservas ENABLE TRIGGER USER;
