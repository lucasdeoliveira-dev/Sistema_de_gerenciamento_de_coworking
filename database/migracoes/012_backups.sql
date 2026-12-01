-- Backups do banco. A API só registra o pedido (e lê a lista); quem copia o
-- banco é o serviço "backup" do Docker, com o usuário dono das tabelas.
-- Assim o usuário da API continua sem permissão para ler o banco inteiro.
CREATE TABLE backups (
    id             BIGINT       GENERATED ALWAYS AS IDENTITY,
    origem         VARCHAR(10)  NOT NULL DEFAULT 'MANUAL',
    status         VARCHAR(15)  NOT NULL DEFAULT 'SOLICITADO',
    solicitado_por UUID,
    solicitado_em  TIMESTAMPTZ  NOT NULL DEFAULT clock_timestamp(),
    iniciado_em    TIMESTAMPTZ,
    concluido_em   TIMESTAMPTZ,
    arquivo        TEXT,
    tamanho_bytes  BIGINT,
    disponivel     BOOLEAN      NOT NULL DEFAULT false,
    erro           TEXT,

    CONSTRAINT pk_backups                PRIMARY KEY (id),
    CONSTRAINT fk_backups_solicitado_por FOREIGN KEY (solicitado_por) REFERENCES usuarios (id),
    CONSTRAINT ck_backups_origem         CHECK (origem IN ('MANUAL', 'AGENDADO')),
    CONSTRAINT ck_backups_status         CHECK (status IN ('SOLICITADO', 'EM_ANDAMENTO', 'CONCLUIDO', 'FALHOU')),
    CONSTRAINT ck_backups_manual         CHECK (origem <> 'MANUAL' OR solicitado_por IS NOT NULL)
);

CREATE UNIQUE INDEX uq_backups_um_por_vez ON backups ((true)) WHERE status IN ('SOLICITADO', 'EM_ANDAMENTO');
CREATE INDEX ix_backups_solicitado_em ON backups (solicitado_em DESC);

COMMENT ON TABLE backups IS 'Pedidos e resultado dos backups. Os arquivos ficam no volume do serviço backup.';
