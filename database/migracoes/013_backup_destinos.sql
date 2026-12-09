-- Destinos do backup: a pasta principal é fixa (C:\backup, criada pelo serviço
-- de backup se não existir) e o ADMIN pode cadastrar uma pasta adicional, que
-- recebe uma cópia de todo backup. Quem confere se a pasta existe é o serviço
-- de backup (a API não enxerga o disco do servidor).
CREATE TABLE backup_configuracao (
    id                    BOOLEAN      NOT NULL DEFAULT true,
    pasta_adicional       VARCHAR(240),
    verificacao           VARCHAR(15)  NOT NULL DEFAULT 'SEM_PASTA',
    verificacao_mensagem  VARCHAR(300),
    verificado_em         TIMESTAMPTZ,
    atualizado_por        UUID,
    atualizado_em         TIMESTAMPTZ  NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT pk_backup_configuracao          PRIMARY KEY (id),
    CONSTRAINT ck_backup_configuracao_unica    CHECK (id),
    CONSTRAINT fk_backup_configuracao_usuario  FOREIGN KEY (atualizado_por) REFERENCES usuarios (id),
    CONSTRAINT ck_backup_configuracao_pasta    CHECK (
        pasta_adicional IS NULL
        OR (pasta_adicional ~ '^C:\\[^<>:"/\\|?*\x01-\x1f]+(\\[^<>:"/\\|?*\x01-\x1f]+)*$'
            AND pasta_adicional !~ '(^|\\)\.\.?(\\|$)'
            AND lower(pasta_adicional) <> 'c:\backup')
    ),
    CONSTRAINT ck_backup_configuracao_verificacao CHECK (
        verificacao IN ('SEM_PASTA', 'VERIFICANDO', 'OK', 'NAO_EXISTE', 'SEM_PERMISSAO')
    )
);

INSERT INTO backup_configuracao (id) VALUES (true);

CREATE OR REPLACE FUNCTION fn_backup_configuracao_reverificar()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.id := true;
    NEW.atualizado_em := clock_timestamp();
    IF NEW.pasta_adicional IS DISTINCT FROM OLD.pasta_adicional THEN
        NEW.verificacao := CASE WHEN NEW.pasta_adicional IS NULL THEN 'SEM_PASTA' ELSE 'VERIFICANDO' END;
        NEW.verificacao_mensagem := NULL;
        NEW.verificado_em := NULL;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_backup_configuracao_reverificar
    BEFORE UPDATE ON backup_configuracao
    FOR EACH ROW EXECUTE FUNCTION fn_backup_configuracao_reverificar();

CREATE TRIGGER trg_backup_configuracao_auditoria
    AFTER UPDATE ON backup_configuracao
    FOR EACH ROW EXECUTE FUNCTION auditoria.fn_registrar_alteracao();

CREATE OR REPLACE FUNCTION fn_backup_configuracao_sem_apagar()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'A configuração de backup não pode ser apagada.' USING ERRCODE = 'SG000';
END;
$$;

CREATE TRIGGER trg_backup_configuracao_sem_apagar
    BEFORE DELETE ON backup_configuracao
    FOR EACH ROW EXECUTE FUNCTION fn_backup_configuracao_sem_apagar();

ALTER TABLE backups
    ADD COLUMN criptografia   VARCHAR(20),
    ADD COLUMN copia_pasta    VARCHAR(240),
    ADD COLUMN copia_status   VARCHAR(12),
    ADD COLUMN copia_erro     VARCHAR(300),
    ADD CONSTRAINT ck_backups_copia_status CHECK (copia_status IS NULL OR copia_status IN ('OK', 'FALHOU', 'SEM_PASTA'));

COMMENT ON TABLE backup_configuracao IS 'Linha única: pasta adicional do backup e o resultado da última verificação feita pelo serviço backup.';
COMMENT ON COLUMN backups.criptografia IS 'Como o arquivo foi protegido (ex.: ZIP AES-256). Nulo nos backups antigos, sem criptografia.';
