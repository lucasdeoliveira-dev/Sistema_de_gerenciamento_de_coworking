-- Catálogo de espaços: descrição, equipamentos disponíveis e termos de uso.
ALTER TABLE espacos
    ADD COLUMN descricao    VARCHAR(1000),
    ADD COLUMN equipamentos TEXT[]        NOT NULL DEFAULT '{}',
    ADD COLUMN termos_uso   VARCHAR(2000);

ALTER TABLE espacos
    ADD CONSTRAINT ck_espacos_descricao
        CHECK (descricao IS NULL OR length(btrim(descricao)) BETWEEN 1 AND 1000),
    ADD CONSTRAINT ck_espacos_termos_uso
        CHECK (termos_uso IS NULL OR length(btrim(termos_uso)) BETWEEN 1 AND 2000),
    ADD CONSTRAINT ck_espacos_equipamentos
        CHECK (cardinality(equipamentos) <= 30 AND array_position(equipamentos, NULL) IS NULL);
