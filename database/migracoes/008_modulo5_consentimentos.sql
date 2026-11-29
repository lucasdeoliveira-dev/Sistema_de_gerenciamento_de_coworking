-- =====================================================================
-- 008 - MÓDULO 5: CADASTROS E RELATÓRIOS
-- Responsável: André Vendruscolo Júnior
-- Registro de consentimento (LGPD): guarda o aceite dos termos no
-- cadastro, com a versão aceita, a data/hora e o IP. Histórico imutável
-- (append-only): nunca se edita um consentimento; registra-se um novo.
-- =====================================================================
CREATE TABLE consentimentos (
    id         UUID         NOT NULL DEFAULT gen_random_uuid(),
    usuario_id UUID         NOT NULL,
    versao     VARCHAR(20)  NOT NULL,
    aceito_em  TIMESTAMPTZ  NOT NULL DEFAULT clock_timestamp(),
    ip         INET,

    CONSTRAINT pk_consentimentos        PRIMARY KEY (id),
    CONSTRAINT fk_consentimentos_usuario FOREIGN KEY (usuario_id)
                                         REFERENCES usuarios (id) ON DELETE CASCADE,
    CONSTRAINT ck_consentimentos_versao CHECK (length(btrim(versao)) >= 1)
);

CREATE INDEX ix_consentimentos_usuario ON consentimentos (usuario_id, aceito_em DESC);

-- Histórico imutável: bloqueia edição de um consentimento já registrado
-- (a função fn_bloquear_alteracao vem da migração 001).
CREATE TRIGGER trg_consentimentos_imutavel
    BEFORE UPDATE ON consentimentos
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_alteracao();

COMMENT ON TABLE consentimentos IS 'Aceites de termos/LGPD. Append-only: nunca editar, sempre inserir um novo.';
